// RAID / NAS capacity math for Yellow-billed Magpie. Pure functions, nothing here touches the page or the network.
// Sizes are decimal terabytes (TB), the way drives are sold.

export type LayoutId =
  | 'single'
  | 'raid0'
  | 'raid1'
  | 'raid5'
  | 'raid6'
  | 'raid10'
  | 'raid50'
  | 'raid60'
  | 'zfs-mirror'
  | 'zfs-mirrors'
  | 'zfs-raidz1'
  | 'zfs-raidz2'
  | 'zfs-raidz3'
  | 'shr'
  | 'shr2'
  | 'unraid1'
  | 'unraid2';

export interface LayoutInfo {
  id: LayoutId;
  label: string;
  group: 'Classic RAID' | 'ZFS' | 'Synology' | 'Unraid';
  /** Needs the "number of groups" input (RAID 50 and 60). */
  groups?: boolean;
  /** Plain-English line shown under the results. */
  blurb: string;
}

export const LAYOUTS: LayoutInfo[] = [
  { id: 'single', label: 'Single drives / JBOD (no redundancy)', group: 'Classic RAID', blurb: 'Every drive stands alone, so you get all the space and lose the data on any drive that fails.' },
  { id: 'raid0', label: 'RAID 0 (stripe, no redundancy)', group: 'Classic RAID', blurb: 'Fast, but one failed drive loses the whole array.' },
  { id: 'raid1', label: 'RAID 1 (mirror)', group: 'Classic RAID', blurb: 'Every drive holds a full copy, so you get the space of one drive.' },
  { id: 'raid5', label: 'RAID 5 (one drive of parity)', group: 'Classic RAID', blurb: 'Survives one failed drive. The array has no protection left while it rebuilds.' },
  { id: 'raid6', label: 'RAID 6 (two drives of parity)', group: 'Classic RAID', blurb: 'Survives two failed drives, including one failing during a rebuild.' },
  { id: 'raid10', label: 'RAID 10 (striped mirrors)', group: 'Classic RAID', blurb: 'Pairs of mirrored drives, striped together. Half the space, fast writes, quick rebuilds.' },
  { id: 'raid50', label: 'RAID 50 (striped RAID 5 groups)', group: 'Classic RAID', groups: true, blurb: 'Several RAID 5 groups striped together. One failure per group is survivable.' },
  { id: 'raid60', label: 'RAID 60 (striped RAID 6 groups)', group: 'Classic RAID', groups: true, blurb: 'Several RAID 6 groups striped together. Two failures per group are survivable.' },
  { id: 'zfs-mirror', label: 'ZFS mirror', group: 'ZFS', blurb: 'One vdev where every drive holds a full copy.' },
  { id: 'zfs-mirrors', label: 'ZFS striped mirrors', group: 'ZFS', blurb: 'Pairs of mirrored drives (several mirror vdevs). The usual ZFS choice for speed and quick resilvers.' },
  { id: 'zfs-raidz1', label: 'ZFS raidz1 (one drive of parity)', group: 'ZFS', blurb: 'A single raidz1 vdev. Like RAID 5, with checksums.' },
  { id: 'zfs-raidz2', label: 'ZFS raidz2 (two drives of parity)', group: 'ZFS', blurb: 'A single raidz2 vdev. Like RAID 6, with checksums.' },
  { id: 'zfs-raidz3', label: 'ZFS raidz3 (three drives of parity)', group: 'ZFS', blurb: 'A single raidz3 vdev. Survives three failed drives.' },
  { id: 'shr', label: 'Synology SHR (one drive of protection)', group: 'Synology', blurb: 'Mixes drive sizes and uses most of the space. Survives one failed drive.' },
  { id: 'shr2', label: 'Synology SHR-2 (two drives of protection)', group: 'Synology', blurb: 'Mixes drive sizes and survives two failed drives.' },
  { id: 'unraid1', label: 'Unraid, one parity drive', group: 'Unraid', blurb: 'The largest drive holds parity. The other drives are used one by one, so sizes can differ.' },
  { id: 'unraid2', label: 'Unraid, two parity drives', group: 'Unraid', blurb: 'The two largest drives hold parity. Survives two failed drives.' }
];

export function layoutInfo(id: LayoutId): LayoutInfo {
  return LAYOUTS.find((l) => l.id === id) as LayoutInfo;
}

export interface Result {
  ok: boolean;
  /** Why the layout can't be used with these drives (only when ok is false). */
  problem?: string;
  drives: number;
  rawTb: number;
  usableTb: number;
  /** Capacity left unused because drive sizes differ. */
  mixedWasteTb: number;
  /** Capacity spent on parity or mirror copies. */
  redundancyTb: number;
  /** Drive failures that are always survivable, and the most that could be survived in the best case. */
  failuresWorst: number;
  failuresBest: number;
  /** Classic RAID write penalty (I/Os per random write), or null when that model doesn't apply. */
  writePenalty: number | null;
  /** 'none' = a failure loses data, 'single' = no protection left while rebuilding, 'multi' = still protected. */
  rebuild: 'none' | 'single' | 'multi';
  /** Terabytes the surviving drives must read to rebuild one drive when no protection is left. */
  rebuildReadTb: number;
}

const NOT_OK = (problem: string): Result => ({
  ok: false,
  problem,
  drives: 0,
  rawTb: 0,
  usableTb: 0,
  mixedWasteTb: 0,
  redundancyTb: 0,
  failuresWorst: 0,
  failuresBest: 0,
  writePenalty: null,
  rebuild: 'none',
  rebuildReadTb: 0
});

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

/**
 * Synology SHR style slicing. Each drive is cut into layers by size; a layer spread over k drives is
 * protected on its own. `parity` is 1 (SHR) or 2 (SHR-2).
 */
function slice(sizes: number[], parity: 1 | 2): { usable: number; redundancy: number; unused: number } {
  const sorted = [...sizes].sort((a, b) => a - b);
  let prev = 0;
  let usable = 0;
  let redundancy = 0;
  let unused = 0;
  for (let i = 0; i < sorted.length; i++) {
    const height = sorted[i] - prev;
    prev = sorted[i];
    if (height <= 0) continue;
    const k = sorted.length - i; // drives that reach this layer
    const layer = height * k;
    let data = 0;
    if (parity === 1) {
      if (k >= 3) data = height * (k - 1);
      else if (k === 2) data = height; // a mirror
    } else {
      if (k >= 4) data = height * (k - 2);
      else if (k === 3) data = height; // three copies
    }
    if (data > 0) {
      usable += data;
      redundancy += layer - data;
    } else {
      unused += layer;
    }
  }
  return { usable, redundancy, unused };
}

/** Works out one layout for the drives that make up the pool (hot spares already taken out). */
export function evaluate(id: LayoutId, sizes: number[], groups = 2): Result {
  const n = sizes.length;
  if (n === 0) return NOT_OK('Add at least one drive.');
  const raw = sum(sizes);
  const min = Math.min(...sizes);
  const max = Math.max(...sizes);

  const build = (p: Partial<Result> & { usableTb: number; failuresWorst: number; failuresBest: number; rebuild: Result['rebuild'] }): Result => {
    const standardWaste = raw - n * min;
    const mixedWasteTb = p.mixedWasteTb ?? standardWaste;
    return {
      ok: true,
      drives: n,
      rawTb: raw,
      mixedWasteTb,
      redundancyTb: p.redundancyTb ?? Math.max(0, raw - p.usableTb - mixedWasteTb),
      writePenalty: null,
      rebuildReadTb: 0,
      ...p
    };
  };

  const need = (count: number, what: string) => (n < count ? NOT_OK(`${what} needs at least ${count} drives. You have ${n}.`) : null);

  switch (id) {
    case 'single':
      return build({ usableTb: raw, mixedWasteTb: 0, failuresWorst: 0, failuresBest: 0, writePenalty: 1, rebuild: 'none' });
    case 'raid0':
      return need(2, 'RAID 0') ?? build({ usableTb: n * min, failuresWorst: 0, failuresBest: 0, writePenalty: 1, rebuild: 'none' });
    case 'raid1':
    case 'zfs-mirror':
      return (
        need(2, id === 'raid1' ? 'RAID 1' : 'A ZFS mirror') ??
        build({
          usableTb: min,
          failuresWorst: n - 1,
          failuresBest: n - 1,
          writePenalty: id === 'raid1' ? n : null,
          rebuild: n >= 3 ? 'multi' : 'single',
          rebuildReadTb: min
        })
      );
    case 'raid5':
    case 'zfs-raidz1':
      return (
        need(3, id === 'raid5' ? 'RAID 5' : 'raidz1') ??
        build({ usableTb: (n - 1) * min, failuresWorst: 1, failuresBest: 1, writePenalty: id === 'raid5' ? 4 : null, rebuild: 'single', rebuildReadTb: (n - 1) * min })
      );
    case 'raid6':
    case 'zfs-raidz2':
      return (
        need(4, id === 'raid6' ? 'RAID 6' : 'raidz2') ??
        build({ usableTb: (n - 2) * min, failuresWorst: 2, failuresBest: 2, writePenalty: id === 'raid6' ? 6 : null, rebuild: 'multi' })
      );
    case 'zfs-raidz3':
      return need(5, 'raidz3') ?? build({ usableTb: (n - 3) * min, failuresWorst: 3, failuresBest: 3, rebuild: 'multi' });
    case 'raid10':
    case 'zfs-mirrors': {
      const tooFew = need(4, id === 'raid10' ? 'RAID 10' : 'Striped mirrors');
      if (tooFew) return tooFew;
      if (n % 2 !== 0) return NOT_OK(`${id === 'raid10' ? 'RAID 10' : 'Striped mirrors'} needs an even number of drives. You have ${n}.`);
      return build({
        usableTb: (n / 2) * min,
        failuresWorst: 1,
        failuresBest: n / 2,
        writePenalty: id === 'raid10' ? 2 : null,
        rebuild: 'single',
        rebuildReadTb: min
      });
    }
    case 'raid50':
    case 'raid60': {
      const per = id === 'raid50' ? 3 : 4;
      const g = Math.max(2, Math.floor(groups));
      if (n < g * per) return NOT_OK(`${id === 'raid50' ? 'RAID 50' : 'RAID 60'} with ${g} groups needs at least ${g * per} drives. You have ${n}.`);
      if (n % g !== 0) return NOT_OK(`${n} drives don't split evenly into ${g} groups.`);
      const k = n / g;
      const parity = id === 'raid50' ? 1 : 2;
      return build({
        usableTb: g * (k - parity) * min,
        failuresWorst: parity,
        failuresBest: parity * g,
        writePenalty: id === 'raid50' ? 4 : 6,
        rebuild: parity === 1 ? 'single' : 'multi',
        rebuildReadTb: (k - 1) * min
      });
    }
    case 'shr':
    case 'shr2': {
      const parity = id === 'shr' ? 1 : 2;
      const tooFew = need(parity === 1 ? 2 : 4, parity === 1 ? 'SHR' : 'SHR-2');
      if (tooFew) return tooFew;
      const s = slice(sizes, parity as 1 | 2);
      if (s.usable <= 0) return NOT_OK('These drives leave no protected space.');
      return build({
        usableTb: s.usable,
        mixedWasteTb: s.unused,
        redundancyTb: s.redundancy,
        failuresWorst: parity,
        failuresBest: parity,
        writePenalty: parity === 1 ? 4 : 6,
        rebuild: parity === 1 ? 'single' : 'multi',
        rebuildReadTb: raw - min
      });
    }
    case 'unraid1':
    case 'unraid2': {
      const parity = id === 'unraid1' ? 1 : 2;
      const tooFew = need(parity + 1, id === 'unraid1' ? 'Unraid with one parity drive' : 'Unraid with two parity drives');
      if (tooFew) return tooFew;
      const sorted = [...sizes].sort((a, b) => b - a);
      const parityTb = sum(sorted.slice(0, parity));
      return build({
        usableTb: raw - parityTb,
        mixedWasteTb: 0,
        redundancyTb: parityTb,
        failuresWorst: parity,
        failuresBest: parity,
        rebuild: parity === 1 ? 'single' : 'multi',
        rebuildReadTb: raw - min
      });
    }
  }
}

/** Takes `spares` hot spares out of the list. A spare has to cover any drive, so the biggest ones are used. */
export function splitSpares(sizes: number[], spares: number): { pool: number[]; spare: number[] } {
  const sorted = [...sizes].sort((a, b) => b - a);
  const count = Math.max(0, Math.min(spares, sorted.length - 1));
  return { spare: sorted.slice(0, count), pool: sorted.slice(count) };
}

const TIB = 2 ** 40;
export const tbToTib = (tb: number) => (tb * 1e12) / TIB;

/** ZFS holds back about 1/32 of the pool as slop space, capped at 128 GiB on current OpenZFS. */
export function zfsSlopTb(poolTb: number): number {
  return Math.min(poolTb / 32, (128 * 2 ** 30) / 1e12);
}

export const isZfs = (id: LayoutId) => id.startsWith('zfs-');

/** Classic estimate: every drive contributes its random IOPS, and each write costs `penalty` of them. */
export function randomWriteIops(drives: number, iopsPerDrive: number, penalty: number): number {
  return (drives * iopsPerDrive) / penalty;
}

/** Hours to refill one replacement drive of `driveTb` at `mbPerSec` (decimal MB/s). */
export function rebuildHours(driveTb: number, mbPerSec: number): number {
  return (driveTb * 1e12) / (mbPerSec * 1e6) / 3600;
}

/**
 * Chance of hitting at least one unreadable sector while reading `readTb` terabytes, when the drive
 * spec says one error per `bitsPerError` bits read. This is spec-sheet worst case: real drives usually do better.
 */
export function unreadableChance(readTb: number, bitsPerError: number): number {
  const bits = readTb * 1e12 * 8;
  return 1 - Math.exp(-bits / bitsPerError);
}
