import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { Camera, Upload, Images, X, Sparkles, ScanLine, Keyboard, CheckCircle2, AlertTriangle, ArrowLeft, Loader2, Video } from 'lucide-react';
import { Badge, Button, Card, Field, PageHeader, ProgressBar, Segmented, Select, SimulatedBadge } from '../../components/ui';
import { VehicleIllustration } from '../../components/vehicle/VehicleIllustration';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { DEMO_VEHICLES, getDemoVehicle } from '../../data/demo-vehicles';
import { isValidVin, simulatedRecognition, simulatedVin } from '../../integrations';
import { useValuations } from '../../store/valuations';
import { useLiveSnapshot } from '../../store/market';
import { useSettings } from '../../store/settings';
import { useUI } from '../../store/ui';
import { newValuation } from '../../services/valuation-engine/valuation-factory';
import { uid } from '../../utils/random';
import type { BodyStyle, CountryCode, FuelType, IdentificationMethod, Vehicle, VehicleSpecification } from '../../types/domain';
import { COUNTRY_CODES } from '../../data/country-profiles';

interface Photo {
  id: string;
  name: string;
  url?: string;
  demoProfileKey?: string;
  angle?: number;
}

const STAGES = 5;

export function NewValuationPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const [method, setMethod] = useState<'photo' | 'vin'>(params.get('method') === 'vin' ? 'vin' : 'photo');
  const [identified, setIdentified] = useState<{ vehicle: Vehicle; method: IdentificationMethod; confidence: number } | null>(null);

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader
        title={t('id.title')}
        sub={identified ? t('id.step.confirm') : t('id.step.identify')}
        actions={<SimulatedBadge />}
      />
      {!identified ? (
        <>
          <Segmented
            value={method}
            onChange={setMethod}
            className="mb-4"
            options={[
              { value: 'photo', label: <span className="inline-flex items-center gap-1.5"><Camera size={14} />{t('id.method.photo')}</span> },
              { value: 'vin', label: <span className="inline-flex items-center gap-1.5"><ScanLine size={14} />{t('id.method.vin')}</span> },
            ]}
          />
          {method === 'photo' ? (
            <PhotoFlow initialDemo={params.get('demo')} onIdentified={setIdentified} />
          ) : (
            <VinFlow onIdentified={setIdentified} />
          )}
        </>
      ) : (
        <ConfirmIdentity {...identified} onBack={() => setIdentified(null)} />
      )}
    </div>
  );
}

/* ---------------------------------- Photo ---------------------------------- */

function PhotoFlow({ initialDemo, onIdentified }: { initialDemo: string | null; onIdentified: (r: { vehicle: Vehicle; method: IdentificationMethod; confidence: number }) => void }) {
  const { t } = useI18n();
  const [photos, setPhotos] = useState<Photo[]>(() => (initialDemo && getDemoVehicle(initialDemo) ? demoSet(initialDemo) : []));
  const [stage, setStage] = useState(-1);
  const [unmatched, setUnmatched] = useState(false);
  const [pickDemo, setPickDemo] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => photos.forEach((p) => p.url && URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, 12)
      .map((f) => ({ id: uid('ph'), name: f.name, url: URL.createObjectURL(f) }));
    setPhotos((p) => [...p, ...next].slice(0, 12));
    setUnmatched(false);
  };

  const analyze = async () => {
    setUnmatched(false);
    for (let i = 0; i < STAGES; i++) {
      setStage(i);
      await new Promise((r) => setTimeout(r, 650));
    }
    const res = await simulatedRecognition.recognize(photos);
    setStage(STAGES);
    if (res.matched && res.profileKey) {
      const v = getDemoVehicle(res.profileKey)!;
      setTimeout(() => onIdentified({ vehicle: v, method: 'photo', confidence: res.confidence }), 450);
    } else {
      setUnmatched(true);
      setStage(-1);
    }
  };
  const running = stage >= 0;

  return (
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5">
      <Card className="card-pad">
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon={<Camera size={16} />} onClick={() => camRef.current?.click()} disabled={running}>
            {t('id.photo.capture')}
          </Button>
          <Button icon={<Upload size={16} />} onClick={() => fileRef.current?.click()} disabled={running}>
            {t('id.photo.upload')}
          </Button>
          <Button variant="outline" icon={<Images size={16} />} onClick={() => setPickDemo((x) => !x)} disabled={running}>
            {t('id.photo.demoSet')}
          </Button>
          <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => addFiles(e.target.files)} aria-label={t('id.photo.capture')} />
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} aria-label={t('id.photo.upload')} />
        </div>
        {pickDemo && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 animate-fadein">
            {DEMO_VEHICLES.map((v) => (
              <button
                key={v.id}
                onClick={() => {
                  setPhotos(demoSet(v.profileKey));
                  setPickDemo(false);
                  setUnmatched(false);
                }}
                className="rounded-xl border border-line p-2 hover:border-accent/50 hover:bg-elevated/40 text-left"
              >
                <VehicleIllustration body={v.spec.bodyStyle} diagram={v.diagram} color={v.color} damage={v.damage} showGround={false} className="w-full text-fg" />
                <div className="text-[11px] font-medium truncate mt-1">{v.spec.make} {v.spec.model}</div>
              </button>
            ))}
          </div>
        )}
        <p className="text-xs text-muted mt-4">{t('id.photo.hint')}</p>
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
          {photos.map((p) => (
            <div key={p.id} className="relative aspect-[4/3] rounded-xl overflow-hidden bg-elevated border border-line group">
              {p.url ? (
                <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
              ) : (
                <PhotoMock profileKey={p.demoProfileKey!} angle={p.angle ?? 0} />
              )}
              {p.demoProfileKey && <span className="absolute left-1.5 bottom-1.5 chip bg-black/60 text-white">{t('id.photo.demoLabel')}</span>}
              {!running && (
                <button
                  onClick={() => setPhotos((x) => x.filter((y) => y.id !== p.id))}
                  className="absolute top-1.5 right-1.5 h-7 w-7 rounded-full bg-black/60 text-white flex items-center justify-center"
                  aria-label={t('id.photo.remove')}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          ))}
          {photos.length === 0 && (
            <button onClick={() => fileRef.current?.click()} className="col-span-2 sm:col-span-3 aspect-[3/1] rounded-xl border-2 border-dashed border-line flex flex-col items-center justify-center text-muted text-sm gap-2 hover:border-accent/50">
              <Upload size={20} />
              {t('id.photo.upload')}
            </button>
          )}
        </div>
      </Card>

      <Card className="card-pad flex flex-col">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{t('id.photo.analyze')}</h2>
          <Badge tone="neutral">{t('id.photo.count', { n: photos.length })}</Badge>
        </div>
        <p className="text-xs text-muted mt-2">{t('id.simNotice')}</p>
        <ol className="mt-4 space-y-3 flex-1">
          {Array.from({ length: STAGES }, (_, i) => {
            const done = stage > i;
            const active = stage === i;
            return (
              <li key={i} className={clsx('flex items-center gap-3 text-sm', !done && !active && 'text-muted')}>
                <span className={clsx('h-6 w-6 rounded-full flex items-center justify-center shrink-0', done ? 'bg-accent text-onaccent' : active ? 'bg-accent2/20 text-accent2' : 'bg-elevated')}>
                  {done ? <CheckCircle2 size={14} /> : active ? <Loader2 size={14} className="animate-spin" /> : i + 1}
                </span>
                {t(`id.stage.${i + 1}` as TranslationKey)}
              </li>
            );
          })}
        </ol>
        {running && <ProgressBar value={Math.min(1, (stage + 1) / STAGES)} tone="info" />}
        {unmatched && (
          <div className="mt-4 rounded-xl bg-warn/10 border border-warn/30 p-3 text-sm space-y-3">
            <p className="flex gap-2">
              <AlertTriangle size={16} className="text-warn shrink-0 mt-0.5" />
              {t('id.result.unmatched')}
            </p>
            <div className="label">{t('id.result.select')}</div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_VEHICLES.map((v) => (
                <button key={v.id} onClick={() => onIdentified({ vehicle: v, method: 'photo', confidence: Math.min(0.6, v.demo.recognitionConfidence) })} className="rounded-lg border border-line px-2 py-1.5 text-xs text-left hover:bg-elevated">
                  {v.spec.make} {v.spec.model} {v.spec.modelYear}
                </button>
              ))}
            </div>
          </div>
        )}
        <Button variant="primary" size="lg" className="mt-4 w-full" icon={<Sparkles size={18} />} disabled={!photos.length || running} onClick={analyze}>
          {t('id.photo.analyze')}
        </Button>
      </Card>
    </div>
  );
}

function demoSet(profileKey: string): Photo[] {
  return [0, 1, 2].map((angle) => ({ id: uid('ph'), name: `${profileKey}-${angle}`, demoProfileKey: profileKey, angle }));
}

function PhotoMock({ profileKey, angle }: { profileKey: string; angle: number }) {
  const v = getDemoVehicle(profileKey)!;
  return (
    <div className={clsx('h-full w-full flex items-center justify-center', angle === 1 ? 'bg-gradient-to-b from-slate-500/20 to-slate-800/30' : 'bg-gradient-to-b from-sky-200/10 to-slate-700/30')}>
      <VehicleIllustration
        body={v.spec.bodyStyle}
        diagram={v.diagram}
        color={v.color}
        damage={v.damage}
        flip={angle === 1}
        className={clsx('text-fg', angle === 2 ? 'w-[150%] -ml-[10%]' : 'w-[92%]')}
      />
    </div>
  );
}

/* ---------------------------------- VIN ---------------------------------- */

function VinFlow({ onIdentified }: { onIdentified: (r: { vehicle: Vehicle; method: IdentificationMethod; confidence: number }) => void }) {
  const { t } = useI18n();
  const [vin, setVin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState<string | null>(null);
  const [camera, setCamera] = useState<'off' | 'on' | 'error'>('off');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => () => streamRef.current?.getTracks().forEach((tr) => tr.stop()), []);

  const startCamera = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCamera('on');
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 0);
    } catch {
      setCamera('error');
    }
  };

  const lookup = async (value: string, m: IdentificationMethod) => {
    const v = value.trim().toUpperCase();
    if (!isValidVin(v)) {
      setError(t('id.vin.invalid'));
      return;
    }
    setError(null);
    const veh = await simulatedVin.decode(v);
    if (!veh) {
      setError(t('id.vin.notFound'));
      return;
    }
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    onIdentified({ vehicle: veh, method: m, confidence: m === 'vin_scan' ? 0.97 : 0.9 });
  };

  const scanPlate = (plate: string) => {
    setScanning(plate);
    setTimeout(() => {
      setVin(plate);
      setScanning(null);
      void lookup(plate, 'vin_scan');
    }, 1100);
  };

  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <Card className="card-pad">
        <h2 className="font-semibold flex items-center gap-2"><ScanLine size={16} />{t('id.vin.cameraTitle')}</h2>
        <div className="relative mt-3 aspect-video rounded-xl bg-black/80 overflow-hidden flex items-center justify-center">
          {camera === 'on' ? (
            <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
          ) : (
            <div className="text-center text-white/70 text-sm px-6">
              {camera === 'error' ? t('id.vin.cameraUnavailable') : <Button variant="secondary" icon={<Video size={16} />} onClick={startCamera}>{t('id.vin.cameraStart')}</Button>}
            </div>
          )}
          <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-16 border-2 border-accent/80 rounded-lg pointer-events-none">
            <div className="absolute inset-x-0 top-0 h-0.5 bg-accent/80 animate-scan" />
          </div>
          {scanning && (
            <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2 text-white">
              <Loader2 className="animate-spin" />
              <span className="text-sm">{t('id.vin.scanning')}</span>
              <span className="font-mono tracking-[0.2em] text-accent">{scanning}</span>
            </div>
          )}
        </div>
        <div className="label mt-4 mb-2">{t('id.vin.demoPlates')}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DEMO_VEHICLES.map((v) => (
            <button
              key={v.id}
              disabled={!!scanning}
              onClick={() => scanPlate(v.vin)}
              className="rounded-lg border border-line bg-elevated/50 px-3 py-2 text-left hover:border-accent/50 disabled:opacity-50"
            >
              <div className="font-mono text-[13px] tracking-wider">{v.vin}</div>
              <div className="text-[10px] text-muted">{v.spec.make} {v.spec.model}</div>
            </button>
          ))}
        </div>
      </Card>
      <Card className="card-pad h-fit">
        <h2 className="font-semibold flex items-center gap-2"><Keyboard size={16} />{t('id.vin.manual')}</h2>
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(vin, 'vin_manual');
          }}
        >
          <Field label={t('id.field.vin')} error={error} htmlFor="vin">
            <input
              id="vin"
              className={clsx('input font-mono tracking-wider uppercase', error && 'input-invalid')}
              maxLength={17}
              value={vin}
              placeholder="DEMVW3C2015PA0001"
              onChange={(e) => {
                setVin(e.target.value.toUpperCase());
                setError(null);
              }}
              autoComplete="off"
            />
          </Field>
          <Button type="submit" variant="primary" className="w-full">
            {t('id.vin.lookup')}
          </Button>
        </form>
        <p className="text-xs text-muted mt-3">{t('id.vin.fictional')}</p>
      </Card>
    </div>
  );
}

/* ---------------------------------- Confirm ---------------------------------- */

function ConfirmIdentity({ vehicle, method, confidence, onBack }: { vehicle: Vehicle; method: IdentificationMethod; confidence: number; onBack: () => void }) {
  const { t, fmt } = useI18n();
  const navigate = useNavigate();
  const add = useValuations((s) => s.add);
  const market = useLiveSnapshot();
  const suppliers = useSettings((s) => s.suppliers);
  const toastFn = useUI((s) => s.toast);
  const setCtx = useUI((s) => s.setCopilotContext);
  const [spec, setSpec] = useState<VehicleSpecification>({ ...vehicle.spec });
  const [country, setCountry] = useState<CountryCode>(vehicle.demo.defaultCountry);
  const [supplierId, setSupplierId] = useState<string>(suppliers.some((s) => s.id === vehicle.demo.defaultSupplierId) ? vehicle.demo.defaultSupplierId : suppliers[0]?.id ?? '');
  const [asking, setAsking] = useState(String(vehicle.demo.suggestedAskingPriceEUR));
  const [touched, setTouched] = useState<Set<keyof VehicleSpecification>>(new Set());

  const set = <K extends keyof VehicleSpecification>(k: K, v: VehicleSpecification[K]) => {
    setSpec((s) => ({ ...s, [k]: v }));
    setTouched((s) => new Set(s).add(k));
  };
  const errors = useMemo(() => {
    const e: Partial<Record<keyof VehicleSpecification | 'asking', string>> = {};
    if (!spec.make.trim()) e.make = t('id.error.required');
    if (!spec.model.trim()) e.model = t('id.error.required');
    if (!(spec.modelYear >= 1980 && spec.modelYear <= 2027)) e.modelYear = t('id.error.year');
    if (!(spec.curbWeightKg >= 500 && spec.curbWeightKg <= 5000)) e.curbWeightKg = t('id.error.weight');
    const a = parseFloat(asking);
    if (!Number.isFinite(a) || a < 0) e.asking = t('set.invalid', { min: 0, max: '∞' });
    return e;
  }, [spec, asking, t]);
  const unverified = vehicle.demo.unverifiedFields.filter((f) => !touched.has(f));

  const proceed = () => {
    if (Object.keys(errors).length) return;
    const v = newValuation(vehicle, market, {
      id: uid('val'),
      now: new Date(),
      identity: { ...spec, vin: vehicle.vin },
      method,
      recognitionConfidence: confidence,
      unverifiedFieldCount: unverified.length,
      country,
      supplierId: supplierId || null,
      askingPrice: parseFloat(asking),
    });
    add(v);
    setCtx(v.id);
    toastFn(t('insp.recalc'), 'info');
    navigate(`/valuations/${v.id}/inspection`);
  };

  const fields: { k: keyof VehicleSpecification; type: 'text' | 'number' }[] = [
    { k: 'make', type: 'text' },
    { k: 'model', type: 'text' },
    { k: 'modelYear', type: 'number' },
    { k: 'engine', type: 'text' },
    { k: 'curbWeightKg', type: 'number' },
  ];

  return (
    <div className="grid lg:grid-cols-[1fr_1.2fr] gap-5">
      <Card className="card-pad">
        <div className="flex items-center justify-between">
          <Badge tone="accent" icon={<CheckCircle2 size={12} />}>{t('id.result.matched')}</Badge>
          <SimulatedBadge />
        </div>
        <VehicleIllustration body={vehicle.spec.bodyStyle} diagram={vehicle.diagram} color={vehicle.color} damage={vehicle.damage} className="w-full text-fg mt-4" title={`${spec.make} ${spec.model}`} />
        <div className="mt-2 text-lg font-semibold">{spec.make} {spec.model} {spec.modelYear}</div>
        <div className="font-mono text-xs text-muted tracking-wider">{vehicle.vin}</div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="label">{t('id.confirm.method')}</dt>
            <dd className="mt-1">{t(`idm.${method}` as TranslationKey)}</dd>
          </div>
          <div>
            <dt className="label">{t('id.confirm.confidence')}</dt>
            <dd className="mt-1 tabular font-semibold">{fmt.pct(confidence)}</dd>
            <ProgressBar value={confidence} tone={confidence > 0.85 ? 'accent' : confidence > 0.65 ? 'info' : 'warn'} />
          </div>
        </dl>
        <div className="mt-4 rounded-xl bg-elevated/60 p-3 text-sm">
          <div className="label mb-1.5">{t('id.confirm.unverified')}</div>
          {unverified.length ? (
            <ul className="space-y-1">
              {unverified.map((f) => (
                <li key={f} className="flex items-center gap-2 text-warn">
                  <AlertTriangle size={13} /> {t(`id.field.${f}` as TranslationKey)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted text-xs">{t('id.confirm.allVerified')}</p>
          )}
          {vehicle.demo.uncertaintyKeys.map((k) => (
            <p key={k} className="text-xs text-muted mt-1">• {t(k as TranslationKey)}</p>
          ))}
        </div>
        <p className="text-xs text-muted mt-3 flex gap-2">
          <AlertTriangle size={13} className="shrink-0 mt-0.5" /> {t('id.confirm.componentsNote')}
        </p>
      </Card>

      <Card className="card-pad">
        <h2 className="font-semibold mb-4">{t('id.confirm.title')}</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {fields.map(({ k, type }) => (
            <Field key={k} label={t(`id.field.${k}` as TranslationKey)} error={errors[k]} htmlFor={`f-${k}`}>
              <input
                id={`f-${k}`}
                className={clsx('input', errors[k] && 'input-invalid')}
                type={type}
                inputMode={type === 'number' ? 'numeric' : undefined}
                value={String(spec[k])}
                onChange={(e) => set(k, (type === 'number' ? Number(e.target.value) : e.target.value) as never)}
              />
              {touched.has(k) && <span className="text-[10px] text-accent2">{t('id.confirm.corrected')}</span>}
            </Field>
          ))}
          <Field label={t('id.field.fuelType')} htmlFor="f-fuel">
            <Select<FuelType> id="f-fuel" value={spec.fuelType} onChange={(v) => set('fuelType', v)} options={(['diesel', 'petrol', 'hybrid', 'electric'] as FuelType[]).map((f) => ({ value: f, label: t(`fuel.${f}` as TranslationKey) }))} />
          </Field>
          <Field label={t('id.field.transmission')} htmlFor="f-tr">
            <Select<'manual' | 'automatic'> id="f-tr" value={spec.transmission} onChange={(v) => set('transmission', v)} options={[{ value: 'manual', label: t('trans.manual') }, { value: 'automatic', label: t('trans.automatic') }]} />
          </Field>
          <Field label={t('id.field.bodyStyle')} htmlFor="f-body">
            <Select<BodyStyle> id="f-body" value={spec.bodyStyle} onChange={(v) => set('bodyStyle', v)} options={(['sedan', 'hatchback', 'liftback', 'estate', 'van'] as BodyStyle[]).map((b) => ({ value: b, label: t(`body.${b}` as TranslationKey) }))} />
          </Field>
          <Field label={t('common.country')} htmlFor="f-country">
            <Select<CountryCode> id="f-country" value={country} onChange={setCountry} options={COUNTRY_CODES.map((c) => ({ value: c, label: t(`country.${c}` as TranslationKey) }))} />
          </Field>
          <Field label={t('common.supplier')} htmlFor="f-sup">
            <Select id="f-sup" value={supplierId} onChange={setSupplierId} options={suppliers.map((s) => ({ value: s.id, label: s.name }))} />
          </Field>
          <Field label={t('id.asking')} error={errors.asking} htmlFor="f-ask">
            <div className="relative">
              <input id="f-ask" className={clsx('input tabular pr-8', errors.asking && 'input-invalid')} inputMode="decimal" value={asking} onChange={(e) => setAsking(e.target.value)} />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">€</span>
            </div>
          </Field>
        </div>
        <div className="flex justify-between gap-2 mt-6">
          <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={onBack}>
            {t('common.back')}
          </Button>
          <Button variant="primary" size="lg" disabled={Object.keys(errors).length > 0} onClick={proceed}>
            {t('id.confirm.proceed')}
          </Button>
        </div>
      </Card>
    </div>
  );
}
