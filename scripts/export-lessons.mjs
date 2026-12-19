// Export Claude's NUBU memory (rules, owner feedback, project facts) into docs/LESSONS.md,
// so any agent (Codex, ChatGPT, a new Claude session) can read the same rules from the repo.
// usage: node scripts/export-lessons.mjs [memoryDir]
import fs from 'node:fs';
import path from 'node:path';

const MEM = process.argv[2] || 'C:/Users/User/.claude/projects/D--NUBU/memory';
const OUT = path.resolve('docs/LESSONS.md');

const groups = [
  ['1. เรื่องเล่า ฮุก และไวรัล', ['nubu-open-loop-scripts', 'nubu-hook-and-member-shots', 'nubu-viral-concept-known-but-not-detailed', 'ep9-hook-bts-costume', 'nubu-address-viewers-by-fandom', 'nubu-centered-hook-text', 'unfoldstories-style-reference', 'viral-content-creator-agent']],
  ['2. ตัวนูบุ', ['nubu-bts-outfit-rule', 'nubu-expression-4-is-sad', 'nubu-name-pronunciation', 'character-detail-lines-flush-edge', 'nubu-rive-round10', 'nubu-rive-round11-denim', 'nubu-rive-round9', 'nubu-lipsync-v3-mouths', 'nubu-got7-outfit-skin']],
  ['3. ศิลปินและคนในฉาก', ['member-art-real-proportions', 'ep19-members-recraft-shadows-extras', 'nubu-people-always-gpt-shadows', 'recraft-mixed-quality-rule', 'bts-rive-recraft-kit', 'bts-suga-progress']],
  ['4. ฉาก 3D (Blender)', ['nubu-scene-realism-checklist', 'nubu-kdrama-cinematic-mood', 'nubu-real-buildings-live-streets', 'nubu-new-scenes-ep14-style', 'nubu-no-full-ai-scenes', 'nubu-scene-colour-variety', 'nubu-reuse-scene-must-vary', 'blender-signs-no-ai-neon', 'real-landmark-side-by-side-check', 'nubu-camera-no-collision-feel', 'nubu-long-take-continuity', 'nubu-cinematic-scenes-lemo-opuscar', 'ep11-owner-feedback', 'ep19-plates-owner-feedback']],
  ['5. ตัดต่อ ซับ เสียง', ['nubu-subtitle-rules', 'nubu-transitions-varied']],
  ['6. วิธีทำงานกับเจ้าของ', ['reply-in-thai', 'nubu-agent-handoff-docs', 'stills-not-video-during-fixes', 'nubu-clip-token-budget', 'nubu-second-brain']],
  ['7. บทเรียนรายตอน (ความผิดพลาดที่ห้ามซ้ำ)', ['ep03-mistakes-lessons', 'ep04-mistakes-lessons', 'ep06-mistakes-lessons', 'ep07-mistakes-lessons', 'ep08-mistakes-lessons', 'ep9-mistakes-lessons', 'ep12-mistakes-lessons', 'ep21-mistakes-lessons', 'ep23-draft1-owner-feedback']],
  ['8. ข้อมูลช่องและผลงาน', ['nubu-clip-performance-insights', 'nubu-metrics-snapshots', 'nubu-monetization-baseline', 'nubu-countdown-series', 'nubu-daily-promise']],
  ['9. ประวัติและสถานะของแต่ละตอน (ข้อมูล ณ วันที่เขียน)', null],
];

const files = fs.readdirSync(MEM).filter(f => f.endsWith('.md') && f !== 'MEMORY.md');
const read = f => {
  const raw = fs.readFileSync(path.join(MEM, f), 'utf8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const fm = m ? m[1] : '', body = (m ? m[2] : raw).trim();
  const get = k => (fm.match(new RegExp('^\\s*' + k + ':\\s*(.*)$', 'm')) || [])[1]?.replace(/^["']|["']$/g, '') || '';
  return { slug: f.replace(/\.md$/, ''), name: get('name'), desc: get('description'), type: get('type'),
    modified: get('modified').slice(0, 10), body: body.replace(/\[\[([^\]]+)\]\]/g, '`$1`') };
};
const all = Object.fromEntries(files.map(f => [f.replace(/\.md$/, ''), read(f)]));
const used = new Set();

let out = `# LESSONS — กฎ คำติชมเจ้าของ และบทเรียนทั้งหมดของ NUBU

> ไฟล์นี้สร้างอัตโนมัติจากความจำของ Claude (\`scripts/export-lessons.mjs\`) — **อย่าแก้ตรงนี้** ให้แก้ต้นทางแล้วรันใหม่
> อัปเดตล่าสุด: ${new Date().toISOString().slice(0, 10)} · ${files.length} หัวข้อ
> ทุก agent (Claude, Codex, ChatGPT) ต้องอ่านหมวด 1–7 ก่อนเริ่มงานใหม่ · หมวด 8–9 อ่านเมื่อต้องการบริบท
> ถ้ากฎสองข้อขัดกัน ให้ถือข้อที่วันที่ใหม่กว่า และถามเจ้าของถ้ายังไม่ชัด
> บางข้อพูดถึงเครื่องมือของ Claude (เช่น SendUserFile, get_usage, side session) — agent อื่นให้ใช้วิธีที่เทียบเท่า

## สารบัญ
${groups.map(([t]) => `- ${t}`).join('\n')}

`;
for (const [title, slugs] of groups) {
  const list = slugs ? slugs.filter(s => all[s]) : Object.keys(all).filter(s => !used.has(s)).sort();
  if (!list.length) continue;
  out += `\n---\n\n## ${title}\n`;
  for (const s of list) {
    used.add(s); const e = all[s];
    out += `\n### ${e.desc || e.name || s}\n<sub>\`${s}\`${e.modified ? ' · ' + e.modified : ''}${e.type ? ' · ' + e.type : ''}</sub>\n\n${e.body}\n`;
  }
}
fs.writeFileSync(OUT, out);
console.log('wrote', OUT, files.length, 'entries,', (out.length / 1024).toFixed(0), 'KB');
