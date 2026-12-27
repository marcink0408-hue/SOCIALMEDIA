import { useMemo, useState } from 'react';
import type { AppData } from '../types';

export default function Step8Publish({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [postLink, setPostLink] = useState(data.project.publish?.postLink || '');
  const credits = useMemo(() => [
    ...data.project.facts.map((fact, index) => `Źródło faktu ${index + 1}: ${fact.sourceName || 'instytucja niepodana'} | ${fact.sourceUrl}`),
    ...data.project.images.map((image, index) => `Materiał ${index + 1}: ${image.title} | autor/instytucja: ${image.author} | prawa/licencja: ${image.license} | obiekt: ${image.sourceUrl || 'uzupełnij link'} | licencja: ${image.licenseUrl || 'uzupełnij link'}`),
  ], [data.project.facts, data.project.images]);

  const description = [
    `📍 ${data.project.topic?.selectedProposal?.title || 'Historia, której nie znasz'}`,
    '',
    data.project.scenario?.aiResponse || 'Dodaj własny opis materiału.',
    '',
    'ŹRÓDŁA I MATERIAŁY:',
    ...credits,
    '',
    '#historia #polskahistoria #archiwum #polskiemiasta',
  ].join('\n');

  const copyDescription = async () => {
    try { await navigator.clipboard.writeText(description); alert('Opis i źródła skopiowane.'); }
    catch { alert('Nie udało się skopiować. Zaznacz tekst ręcznie.'); }
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center gap-3 mb-3">
          <span className="step-badge">8</span>
          <div><h3 className="text-xl font-bold">Pakiet publikacyjny</h3><p className="text-sm text-slate-400">Opis, narracja i odniesienia do wykorzystanych źródeł.</p></div>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 mb-4 max-h-[520px] overflow-y-auto">
          <pre className="whitespace-pre-wrap break-words text-sm leading-relaxed font-sans">{description}</pre>
        </div>
        <button className="btn-primary w-full mb-3" onClick={copyDescription}>Kopiuj opis i źródła</button>
        <a href="https://business.facebook.com/latest/composer" target="_blank" rel="noopener noreferrer" className="open-tab-btn w-full justify-center">Otwórz Meta Business Suite ↗</a>
        <p className="text-sm text-slate-400 mt-3">Przed publikacją sprawdź prawa do wszystkich zdjęć i muzyki. Podaj wymagane informacje o autorach i licencjach w opisie lub przypiętym komentarzu.</p>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold mb-3">Kontrola źródeł przed publikacją</h3>
        <div className="space-y-2">
          {data.project.facts.map((fact, index) => (
            <div key={fact.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-900 p-3">
              <div><p className="text-sm">Fakt {index + 1}: {fact.verified ? 'zweryfikowany' : 'wymaga weryfikacji'}</p>{fact.sourceName && <p className="text-xs text-slate-400">{fact.sourceName}</p>}<a className="text-xs text-cyan-400 underline break-all" href={fact.sourceUrl} target="_blank" rel="noopener noreferrer">{fact.sourceUrl}</a></div>
              <span className={fact.verified ? 'text-green-400' : 'text-amber-300'}>{fact.verified ? '✓' : '!'}</span>
            </div>
          ))}
          {data.project.images.map(image => (
            <div key={image.id} className="rounded-lg bg-slate-900 p-3">
              <p className="text-sm font-medium">{image.title}</p>
              <p className="text-xs text-slate-400">Autor: {image.author} · Licencja: {image.license}</p>
              {image.sourceUrl && <a className="text-xs text-cyan-400 underline break-all block" href={image.sourceUrl} target="_blank" rel="noopener noreferrer">Otwórz oryginalny obiekt ↗</a>}
              {image.licenseUrl && <a className="text-xs text-cyan-400 underline break-all" href={image.licenseUrl} target="_blank" rel="noopener noreferrer">Otwórz kartę obiektu/licencji ↗</a>}
            </div>
          ))}
          {credits.length === 0 && <p className="text-sm text-slate-500">Brak zapisanych źródeł. Uzupełnij kroki 2 i 4.</p>}
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold mb-3">Potwierdzenie publikacji</h3>
        <input className="input" value={postLink} onChange={e => {
          setPostLink(e.target.value);
          const next = { ...data };
          next.project.publish = next.project.publish || { description: '', hashtags: [], scheduledTime: '', metaBusinessSuiteOpened: false, postLink: '', published: false };
          next.project.publish.postLink = e.target.value;
          next.project.publish.published = !!e.target.value;
          next.project.publish.description = description;
          onUpdate(next);
        }} placeholder="Wklej link do opublikowanego posta…" />
        <p className="text-sm text-slate-400 mt-2">Link zostanie zapisany w projekcie. Wyniki posta możesz dodać w zakładce „Wyniki”.</p>
      </div>
      {data.project.publish?.published && <div className="rounded-xl border border-green-700 bg-green-900/20 p-4"><p className="text-sm text-green-200">Link do publikacji zapisany.</p></div>}
    </div>
  );
}
