// Funções seguras para o navegador e para o servidor.

export function fmt(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "–";
  return (Math.round(n * 10) / 10).toString().replace(".", ",");
}

export function stats(values: number[]) {
  const nums = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!nums.length) return null;
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  const mid = Math.floor(nums.length / 2);
  const median = nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
  const counts = new Map<number, number>();
  for (const n of nums) counts.set(n, (counts.get(n) || 0) + 1);
  return { avg, median, min: nums[0], max: nums[nums.length - 1], counts: [...counts.entries()].sort((a, b) => a[0] - b[0]) };
}
