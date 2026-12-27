import type { AppData } from '../types';
import Step1Topic from './Step1Topic';
import Step2Facts from './Step2Facts';
import Step3Scenario from './Step3Scenario';
import Step4Images from './Step4Images';
import Step5Voice from './Step5Voice';
import Step6Video from './Step6Video';
import Step7Control from './Step7Control';
import Step8Publish from './Step8Publish';

export default function Kreator({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  return (
    <section className="max-w-4xl mx-auto">
      <div className="card mb-6">
        <h2 className="text-2xl font-bold mb-2">Kreator roli – Krok {data.project.currentStep} z 8</h2>
        <div className="flex gap-2 justify-between mb-4">
          <button className="btn-secondary disabled:opacity-50" disabled={data.project.currentStep === 1} onClick={() => {
            const next = { ...data }; next.project.currentStep = Math.max(1, next.project.currentStep - 1); onUpdate(next);
          }}>Wstecz</button>
          <button className="btn-primary" onClick={() => {
            const next = { ...data }; next.project.currentStep = Math.min(8, next.project.currentStep + 1); onUpdate(next);
          }}>Dalej</button>
        </div>
        <div className="instruction">Zapis postępu jest automatyczny (localStorage). Możesz wyeksportować dane w Ustawieniach.</div>
      </div>

      {data.project.currentStep === 1 && <Step1Topic data={data} onUpdate={onUpdate} />}
      {data.project.currentStep === 2 && <Step2Facts data={data} onUpdate={onUpdate} />}
      {data.project.currentStep === 3 && <Step3Scenario data={data} onUpdate={onUpdate} />}
      {data.project.currentStep === 4 && <Step4Images data={data} onUpdate={onUpdate} />}
      {data.project.currentStep === 5 && <Step5Voice data={data} onUpdate={onUpdate} />}
      {data.project.currentStep === 6 && <Step6Video data={data} onUpdate={onUpdate} />}
      {data.project.currentStep === 7 && <Step7Control data={data} onUpdate={onUpdate} />}
      {data.project.currentStep === 8 && <Step8Publish data={data} onUpdate={onUpdate} />}
    </section>
  );
}