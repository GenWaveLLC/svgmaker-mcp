import * as path from 'path';

/** Output path for a result made from `input`: same folder, `suffix` added, `.svg` extension. */
export function outputPathFor(input: string, suffix = ''): string {
  const parsed = path.parse(input);
  return path.join(parsed.dir, `${parsed.name}${suffix}.svg`);
}

/** A file name from a prompt: its first words, lowercase, joined by hyphens. */
export function slugFromPrompt(prompt: string): string {
  const slug = prompt
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 6)
    .join('-')
    .slice(0, 50)
    .replace(/-+$/, '');
  return slug || 'svgmaker';
}

/** The first of `wanted`, `name-1`, `name-2`… that does not exist yet. */
export async function freePath(
  wanted: string,
  exists: (candidate: string) => Promise<boolean>
): Promise<string> {
  if (!(await exists(wanted))) return wanted;
  const parsed = path.parse(wanted);
  for (let n = 1; ; n++) {
    const candidate = path.join(parsed.dir, `${parsed.name}-${n}${parsed.ext}`);
    if (!(await exists(candidate))) return candidate;
  }
}
