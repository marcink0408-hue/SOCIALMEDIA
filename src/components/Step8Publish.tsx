import { useState } from 'react';
import type { AppData } from '../types';

export default function Step8Publish({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [postLink, setPostLink] = useState(data.project.publish?.postLink || '');

  const description = `📍 ${data.project.topic?.selectedArticle?.title || 'Tajemnice polskich miast'}\n\nWpisz swój opis tutaj.\n\nŹródło: ${data.project.topic?.selectedArticle?.url || ''}\nAutorzy zdjęć: ${data.project.images.map(i => i.author).join(', ')}\n\n#rolka #polskiemiasta #historia #legendy`;

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold mb-3">8. Publikacja</h3>
        <p className="text-sm text-slate-400 mb-4">Otwórz Meta Business Suite, dodaj plik, wklej opis, zaplanuj na 18:00.</p>
        <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 mb-4 max-h-64 overflow-y-auto font-mono text-sm">
          {description}
        </div>
        <a href="https://business.facebook.com/latest/composer" target="_blank" rel="noopener noreferrer" className="open-tab-btn w-full mb-4">Otwórz Meta Business Suite</a>
        <p className="text-sm text-slate-400">Instrukcja: wybierz rolkę → dodaj plik → wklej opis powyżej → zaplanuj na 18:00.</p>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold mb-3">Potwierdzenie</h3>
        <input className="input" value={postLink} onChange={e => {
          setPostLink(e.target.value);
          const next = { ...data };
          next.project.publish = (next.project.publish || { description: '', hashtags: [], scheduledTime: '', metaBusinessSuiteOpened: false, postLink: '', published: false });
          next.project.publish.postLink = e.target.value;
          next.project.publish.published = !!e.target.value;
          onUpdate(next);
        }} placeholder="Wklej link do opublikowanego posta…" />
        <p className="text-sm text-slate-400 mt-2">Wklej link do posta z Facebooka, aby zapisać wynik w zakładce Wyniki.</p>
      </div>

      {data.project.publish?.published && (
        <div className="bg-green-900/20 border border-green-700 rounded-xl p-4">
          <p className="text-sm text-green-200">✓ Rolka opublikowana! Możesz teraz dodać wynik w zakładce „Wyniki”.</p>
        </div>
      )}
    </div>
  );
}