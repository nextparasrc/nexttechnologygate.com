// Prints every image prompt, fully assembled, ready to paste into an
// image-generation model, along with where to save each result.
//
//   pnpm images:prompts               all briefs
//   pnpm images:prompts -- --missing  only images not created yet
//   pnpm images:prompts -- --json     machine-readable output
//   pnpm images:prompts -- --check    exit 1 if a product has no brief or a brief is stale
//
// Runs on Node's built-in TypeScript support (Node >= 22.18).

import { auditImageBriefs, imageBriefs } from '../src/lib/images.ts';

const args = new Set(process.argv.slice(2));
const onlyMissing = args.has('--missing');
const asJson = args.has('--json');
const check = args.has('--check');

const all = imageBriefs();
const briefs = onlyMissing ? all.filter((b) => !b.existing) : all;
const { missingBriefs, orphanBriefs } = auditImageBriefs();

if (asJson) {
  console.log(JSON.stringify({ briefs, missingBriefs, orphanBriefs }, null, 2));
} else {
  const tally = (list: typeof all) => `${list.filter((b) => b.existing).length}/${list.length}`;
  const launch = all.filter((b) => !b.hidden);
  const later = all.filter((b) => b.hidden);
  const lines: string[] = [
    `# Image prompts: launch ${tally(launch)} created · hidden products ${tally(later)} created`,
    '',
    'Save each image at the path shown, as .webp, .png or .jpg, then rebuild.',
    '',
  ];

  for (const b of briefs) {
    const status = b.existing ? `✓ created (${b.existing})` : '○ missing';
    lines.push(
      `## ${b.label}${b.hidden ? '  [hidden product: launch later]' : ''}`,
      `Status:   ${status}`,
      `Save as:  ${b.saveAs}.webp`,
      `Size:     ${b.width}×${b.height} (${b.aspect})`,
      `Used on:  ${b.usedOn}`,
      '',
      'Prompt:',
      b.prompt,
      '',
      'Negative prompt:',
      b.negative,
      '',
      '---',
      '',
    );
  }

  if (briefs.length === 0) lines.push('Nothing to do: every image has been created.');
  console.log(lines.join('\n'));
}

if (missingBriefs.length > 0) {
  console.error(`⚠ Products without an image brief (add to src/data/image-prompts.ts): ${missingBriefs.join(', ')}`);
}
if (orphanBriefs.length > 0) {
  console.error(`⚠ Image briefs for unknown product ids (remove or rename): ${orphanBriefs.join(', ')}`);
}
if (check && (missingBriefs.length > 0 || orphanBriefs.length > 0)) {
  process.exitCode = 1;
}
