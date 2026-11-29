import JSZip from 'jszip';
import { splitIntoChapters, type ParsedBook, type ParsedChapter } from './split';

/** .epub — это zip-архив с HTML-страницами. Читаем их в порядке «корешка» книги (spine). */
export async function parseEpub(buf: ArrayBuffer, fallbackTitle: string): Promise<ParsedBook> {
  const zip = await JSZip.loadAsync(buf);
  const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml');
  const container = await zip.file('META-INF/container.xml')?.async('string');
  const opfPath = container ? xml(container).querySelector('rootfile')?.getAttribute('full-path') : null;
  if (!opfPath) throw new Error('no opf');
  const opf = xml((await zip.file(opfPath)?.async('string')) ?? '');
  const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';

  const title = opf.getElementsByTagName('dc:title')[0]?.textContent?.trim() || fallbackTitle;
  const author = opf.getElementsByTagName('dc:creator')[0]?.textContent?.trim() || '';
  const manifest = new Map<string, string>();
  for (const item of Array.from(opf.getElementsByTagName('item'))) {
    manifest.set(item.getAttribute('id') ?? '', item.getAttribute('href') ?? '');
  }

  const chapters: ParsedChapter[] = [];
  for (const ref of Array.from(opf.getElementsByTagName('itemref'))) {
    const href = manifest.get(ref.getAttribute('idref') ?? '');
    if (!href) continue;
    const path = decodeURIComponent(base + href.split('#')[0]);
    const html = await zip.file(path)?.async('string');
    if (!html) continue;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const headingEl = doc.querySelector('h1, h2, h3');
    const heading = headingEl?.textContent?.trim();
    headingEl?.remove(); // заголовок — в названии главы, в тексте он не нужен
    // Абзацы и заголовки по отдельным строкам
    doc.querySelectorAll('p, div, h1, h2, h3, h4, li, br').forEach((el) => el.append('\n'));
    const text = (doc.body?.textContent ?? '').replace(/\n\s*\n+/g, '\n').trim();
    if (text.length < 40) continue; // обложка, оглавление из одной строки
    chapters.push({ title: heading || `Раздел ${chapters.length + 1}`, text });
  }
  // Если книга сложена в один большой файл — пробуем найти главы внутри.
  if (chapters.length === 1) return { title, author, chapters: splitIntoChapters(chapters[0].text) };
  return { title, author, chapters };
}
