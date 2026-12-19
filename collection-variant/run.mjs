// Batch builder & checker for collection-helium (69 *-geminihelium) and collection-mixed (69 *-mixed).
// Usage: node collection-variant/run.mjs <helium|mixed> <build|check|gallery> [numbers...]
import { build } from 'esbuild';
import { readFileSync as read, writeFileSync as save, existsSync, mkdirSync, statSync, copyFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { catalog, entry, locationOf, hash, symbolic, number, notes } from '../collection/progress.mjs';
import { plan } from '../collection/poses.js';
import costumes from '../collection/costumes.json' with { type: 'json' };
import palettes from './palettes.json' with { type: 'json' };
import { unpack, armature } from '../scenes/birth-of-venus-geminihelium/ensemble/rig.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const [variant, task = 'build', ...selected] = process.argv.slice(2);
assert(['helium', 'mixed'].includes(variant), 'variant must be helium or mixed');
assert(['build', 'check', 'gallery'].includes(task), 'task must be build, check, or gallery');

const SUFFIX = variant === 'helium' ? '-geminihelium' : '-mixed';
const HERO_DIR = join(root, 'scenes', variant === 'helium' ? 'birth-of-venus-geminihelium' : 'birth-of-venus-mixed');
const OUT_META_DIR = join(root, variant === 'helium' ? 'collection-helium' : 'collection-mixed');
mkdirSync(OUT_META_DIR, { recursive: true });

const baseSlug = r => r.slug.replace(/-gpt6\.3a$/, '');
const variantSlug = r => baseSlug(r) + SUFFIX;
const variantDir = r => join(root, 'scenes', variantSlug(r));
const variantEntry = r => (r.no === 27 ? entry(r) : 'study.html');
const galleryHref = `../../${variant === 'helium' ? 'collection-helium' : 'collection-mixed'}/gallery.html`;
const target = r => `../${variantSlug(r)}/${variantEntry(r)}`;

const txt = f => read(f, 'utf8');
const base64 = f => read(f).toString('base64');
const jpegData = f => 'data:image/jpeg;base64,' + base64(f);
const cloneFile = (src, dst) => {
  if (existsSync(dst) && statSync(dst).size === statSync(src).size) return;
  try { execFileSync('cp', ['-c', src, dst]); } catch { copyFileSync(src, dst); }
};

const envNames = { sea: '海岸', garden: '庭园', meadow: '原野', grove: '林间', bath: '浴场', hall: '柱厅', silk: '帷幕', forum: '广场', city: '街巷', cloud: '云端' };
const rows = catalog.filter(r => r.no !== 27 && (!selected.length || selected.some(id => r.no === +id || r.slug === id || variantSlug(r) === id)));

let model, bases, skies, template;
if (task === 'build' || task === 'check') {
  const cwd = process.cwd();
  try { process.chdir(HERO_DIR); ({ model } = await import(join(HERO_DIR, 'ensemble/pack.mjs'))); }
  finally { process.chdir(cwd); }
  bases = unpack(model);
}

if (task === 'build') {
  skies = variant === 'helium'
    ? [jpegData(join(HERO_DIR, 'immersion/sky-360.jpg'))]
    : [jpegData(join(HERO_DIR, 'immersion/dawn.jpg')), jpegData(join(HERO_DIR, 'immersion/west.jpg'))];

  const bundled = await build({
    entryPoints: [join(here, 'viewer.js')],
    bundle: true, write: false, format: 'iife', target: 'es2020', minify: true,
    define: { __VARIANT__: JSON.stringify(variant) },
    alias: { '@variant': HERO_DIR }
  });
  const code = bundled.outputFiles[0].text.replace(/<\/script/ig, '<\\/script');
  template = txt(join(here, 'page.html'))
    .replaceAll('__GALLERY__', galleryHref)
    .replace('__CODE__', () => code)
    .replace('</body>', () => `<!--\n${txt(join(root, 'node_modules/three/LICENSE'))}\n--></body>`);
}

for (const row of rows) {
  const { no: n, title, year, artist, sources } = row;
  const srcFolder = locationOf(row);
  const dstFolder = variantDir(row);
  const vSlug = variantSlug(row);
  const allegory = symbolic(row);
  const cast = plan(row);

  if (task === 'build') {
    mkdirSync(dstFolder, { recursive: true });
    // Copy/APFS-clone verified assets cleanly from gpt6.3a folder (zero bytes overhead on APFS!)
    if (allegory) {
      cloneFile(join(srcFolder, 'emblem.svg'), join(dstFolder, 'emblem.svg'));
    } else {
      cloneFile(join(srcFolder, 'thumb.jpg'), join(dstFolder, 'thumb.jpg'));
      for (let i = 0; i < sources.length; i++) {
        cloneFile(join(srcFolder, `relief${i}.bin`), join(dstFolder, `relief${i}.bin`));
        cloneFile(join(srcFolder, `relief${i}.sha256`), join(dstFolder, `relief${i}.sha256`));
        cloneFile(join(srcFolder, `texture${i}.jpg`), join(dstFolder, `texture${i}.jpg`));
      }
    }
    const manifest = {
      title: baseSlug(row).split('-').map(s => s[0].toUpperCase() + s.slice(1)).join(' ') + (variant === 'helium' ? ' (Helium)' : ' (Mixed)'),
      titleZh: `${title}（${variant === 'helium' ? 'Helium' : '融合版'}）`,
      artist, year,
      preview: allegory ? 'emblem.svg' : 'thumb.jpg',
      build: ['build.mjs'],
      check: ['check.mjs'],
      pages: ['study.html']
    };
    save(join(dstFolder, 'scene.json'), JSON.stringify(manifest, null, 2) + '\n');
    save(join(dstFolder, 'build.mjs'), `process.argv=[process.execPath,import.meta.filename,'${variant}','build','${n}'];\nawait import('../../collection-variant/run.mjs');\n`);
    save(join(dstFolder, 'check.mjs'), `process.argv=[process.execPath,import.meta.filename,'${variant}','check','${n}'];\nawait import('../../collection-variant/run.mjs');\n`);
    save(join(dstFolder, 'README.md'), `# ${number(n)} · ${title}（${variant === 'helium' ? 'Helium 对照版' : 'GPT6.3a × Helium 融合版'}）\n\n${artist} · ${year} · ${envNames[row.environment]} · ${cast.length} 人雕塑习作\n\n打开 \`study.html\` 离线体验（支持原画 / 浮雕 / **素描浮雕** / 360° 雕塑 / 调姿台）。\n\n${notes[n] ? notes[n] + '\n\n' : ''}构建命令：\`node collection-variant/run.mjs ${variant} build ${n}\`\n`);

    const bdPath = join(here, 'backdrops', `${n}.jpg`);
    const data = {
      row: { ...row, slug: vSlug },
      model,
      sky: skies,
      palette: palettes[String(n)] || null,
      backdrop: existsSync(bdPath) ? jpegData(bdPath) : null,
      images: allegory ? [] : sources.map((_, i) => jpegData(join(dstFolder, `texture${i}.jpg`))),
      grids: allegory ? [] : sources.map((_, i) => base64(join(dstFolder, `relief${i}.bin`))),
      prev: target(catalog[(n + 68) % 70]),
      next: target(catalog[n % 70])
    };
    const output = template.replace('__DATA__', () => JSON.stringify(data).replace(/</g, '\\u003c'));
    assert(output.includes('</html>'));
    save(join(dstFolder, 'study.html'), output);
  } else if (task === 'check') {
    const wardrobe = costumes[n].split(' ');
    assert.equal(wardrobe.length, cast.length, `wardrobe mismatch in ${vSlug}`);
    for (const p of cast) {
      const r = armature(bases[p.type], p);
      const j = r.update();
      assert.equal(Object.keys(j).length, 163);
      for (const [k, joint] of Object.entries(j)) {
        const bone = bases[p.type].pts[k];
        assert(Math.abs(joint.start.distanceTo(joint.end) - bone.a.distanceTo(bone.b)) < 1e-5);
      }
      assert(r.geo.attributes.position.array.every(Number.isFinite));
      r.edits['upperarm01.L'] = [8, 7, 12];
      assert(r.update()['wrist.L'].start.distanceTo(j['wrist.L'].start) > 0.01);
      r.geo.dispose();
    }
    if (!allegory) {
      for (let i = 0; i < sources.length; i++) {
        assert.equal(statSync(join(dstFolder, `relief${i}.bin`)).size, 65536);
        assert.equal(txt(join(dstFolder, `relief${i}.sha256`)).trim(), sources[i].sha256);
        assert(statSync(join(dstFolder, `texture${i}.jpg`)).size > 1024);
      }
    }
    assert(existsSync(join(dstFolder, 'study.html')), `missing study.html in ${vSlug}`);
  }
}

if (task === 'build' || task === 'gallery') {
  const cards = catalog.map(row => {
    const venus = row.no === 27;
    const vSlug = variantSlug(row);
    const local = `../scenes/${vSlug}/`;
    const pg = variantEntry(row);
    return {
      ...row,
      slug: vSlug,
      area: envNames[row.environment],
      url: local + pg,
      available: existsSync(join(root, 'scenes', vSlug, pg)),
      thumb: local + (venus ? 'preview.png' : symbolic(row) ? 'emblem.svg' : 'thumb.jpg'),
      count: venus ? 22 : row.cast.length
    };
  });
  const tpl = txt(join(root, 'collection/gallery.template.html'))
    .replaceAll('画境漫游', variant === 'helium' ? '画境漫游 · Helium 版' : '画境漫游 · 融合版 (Mixed)')
    .replaceAll('href="progress.html"', 'href="../collection/progress.html"')
    .replace('__CARDS__', () => JSON.stringify(cards).replace(/</g, '\\u003c'));
  save(join(OUT_META_DIR, 'gallery.html'), tpl);
}
console.log(`${variant} ${task}: ${rows.length} collection scenes OK`);
