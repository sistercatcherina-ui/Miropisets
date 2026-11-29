import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ParseError } from './index';
import { splitIntoChapters, type ParsedBook } from './split';

GlobalWorkerOptions.workerSrc = workerUrl;

/** .pdf с текстовым слоем. Сканы (картинки страниц) прочитать нельзя — сообщаем об этом. */
export async function parsePdf(buf: ArrayBuffer, fallbackTitle: string): Promise<ParsedBook> {
  const pdf = await getDocument({ data: new Uint8Array(buf) }).promise;
  let text = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = item.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) text += '\n';
      text += item.str;
      if (item.hasEOL) text += '\n';
      lastY = y;
    }
    text += '\n\n';
  }
  const meta = await pdf.getMetadata().catch(() => null);
  const info = (meta?.info ?? {}) as { Title?: string; Author?: string };
  if (text.replace(/\s/g, '').length < 200) throw new ParseError('scan');
  return {
    title: info.Title?.trim() || fallbackTitle,
    author: info.Author?.trim() || '',
    chapters: splitIntoChapters(text),
  };
}
