import { ru } from './ru';

// Сейчас язык один. Когда появятся другие, здесь будет выбор по настройке.
export const t = ru;

const dateFmt = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(ts: number): string {
  return dateFmt.format(new Date(ts));
}
