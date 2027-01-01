import React, { useMemo, useState } from 'react';
import { Camera, Droplets, Dumbbell, Moon, Plus, Trash2 } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  ProgressBar,
  Select,
  Textarea,
} from '../components/ui';
import { repository } from '../data';
import { useUpsertItem } from '../hooks/useSoleilData';
import { getTodayISO, uid } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { HealthLog, MealEntry, SoleilDatabaseSnapshot, WorkoutExercise } from '../types/domain';

export const HealthPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const user = useAppStore((s) => s.user);
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertHealth = useUpsertItem('healthLogs');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const plan = data.yearPlans[0];
  const targetMin = plan?.weightTargetMinKg ?? 52;
  const targetMax = plan?.weightTargetMaxKg ?? 55;
  const startWeight = plan?.weightStartKg ?? 45;

  const [selectedDate, setSelectedDate] = useState(todayISO);
  const existing = data.healthLogs.find((h) => h.logDate === selectedDate);

  const [weightKg, setWeightKg] = useState(existing?.weightKg ? String(existing.weightKg) : '');
  const [waterLiters, setWaterLiters] = useState(String(existing?.waterLiters ?? 0));
  const [sleepHours, setSleepHours] = useState(String(existing?.sleepHours ?? 0));
  const [bedtime, setBedtime] = useState(existing?.sleepBedtime ?? '23:00');
  const [waketime, setWaketime] = useState(existing?.sleepWaketime ?? '07:00');
  const [energyLevel, setEnergyLevel] = useState(String(existing?.energyLevel ?? 6));
  const [isRestDay, setIsRestDay] = useState(existing?.isRestDay ?? false);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [chestCm, setChestCm] = useState(existing?.chestCm ? String(existing.chestCm) : '');
  const [waistCm, setWaistCm] = useState(existing?.waistCm ? String(existing.waistCm) : '');
  const [armsCm, setArmsCm] = useState(existing?.armsCm ? String(existing.armsCm) : '');
  const [meals, setMeals] = useState<MealEntry[]>(existing?.meals ?? []);
  const [workout, setWorkout] = useState<WorkoutExercise[]>(existing?.workout ?? []);

  const [exName, setExName] = useState('');
  const [exSets, setExSets] = useState('3');
  const [exReps, setExReps] = useState('12');
  const [mealSlot, setMealSlot] = useState<MealEntry['slot']>('Breakfast');
  const [mealDesc, setMealDesc] = useState('');

  const loadDate = (d: string) => {
    setSelectedDate(d);
    const h = data.healthLogs.find((x) => x.logDate === d);
    setWeightKg(h?.weightKg ? String(h.weightKg) : '');
    setWaterLiters(String(h?.waterLiters ?? 0));
    setSleepHours(String(h?.sleepHours ?? 0));
    setBedtime(h?.sleepBedtime ?? '23:00');
    setWaketime(h?.sleepWaketime ?? '07:00');
    setEnergyLevel(String(h?.energyLevel ?? 6));
    setIsRestDay(h?.isRestDay ?? false);
    setNotes(h?.notes ?? '');
    setChestCm(h?.chestCm ? String(h.chestCm) : '');
    setWaistCm(h?.waistCm ? String(h.waistCm) : '');
    setArmsCm(h?.armsCm ? String(h.armsCm) : '');
    setMeals(h?.meals ?? []);
    setWorkout(h?.workout ?? []);
  };

  const saveDay = async (override?: Partial<HealthLog>) => {
    const now = new Date().toISOString();
    const record: HealthLog = {
      id: existing?.id ?? uid('hlth'),
      logDate: selectedDate,
      weightKg: weightKg ? Number(weightKg) : undefined,
      chestCm: chestCm ? Number(chestCm) : undefined,
      waistCm: waistCm ? Number(waistCm) : undefined,
      armsCm: armsCm ? Number(armsCm) : undefined,
      waterLiters: Math.max(0, Number(waterLiters) || 0),
      sleepHours: Math.max(0, Number(sleepHours) || 0),
      sleepBedtime: bedtime,
      sleepWaketime: waketime,
      energyLevel: Math.min(10, Math.max(1, Number(energyLevel) || 6)),
      isRestDay,
      meals,
      workout,
      notes,
      photoDataUrl: existing?.photoDataUrl,
      photoPath: existing?.photoPath,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      ...override,
    };
    await upsertHealth.mutateAsync(record);
    pushToast({ message: 'Health log saved.', tone: 'success' });
  };

  const uploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    try {
      const up = await repository.uploadPrivateFile(user.id, 'health', file);
      await saveDay({ photoDataUrl: up.dataUrl, photoPath: up.path });
      pushToast({ message: 'Private progress photo stored.', tone: 'success' });
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Upload failed.', tone: 'error' });
    }
    e.target.value = '';
  };

  const weightSeries = useMemo(
    () =>
      [...data.healthLogs]
        .filter((h) => h.weightKg && h.weightKg > 0)
        .sort((a, b) => a.logDate.localeCompare(b.logDate))
        .map((h) => ({ date: h.logDate.slice(5), weight: h.weightKg })),
    [data.healthLogs],
  );

  const latestWeight = weightSeries[weightSeries.length - 1]?.weight ?? startWeight;
  const weightProgress = Math.max(0, Math.min(100, ((latestWeight - startWeight) / Math.max(1, targetMin - startWeight)) * 100));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Body & Recovery"
        title="Fitness & Health"
        description={`Gentle, sustainable strength building from ${startWeight} kg toward ${targetMin}–${targetMax} kg · Vegetarian nourishment & rest days honored.`}
        actions={<Input type="date" value={selectedDate} onChange={(e) => loadDate(e.target.value)} className="w-auto h-9" />}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4 space-y-2">
          <p className="text-[11px] text-[var(--text-muted)]">Current weight</p>
          <p className="text-2xl font-semibold tabular-nums">{latestWeight} kg</p>
          <ProgressBar value={weightProgress} />
        </Card>
        <Card className="p-4 space-y-1">
          <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1"><Droplets className="w-3 h-3 text-[var(--accent)]" /> Water today</p>
          <p className="text-2xl font-semibold tabular-nums">{waterLiters} L</p>
        </Card>
        <Card className="p-4 space-y-1">
          <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1"><Moon className="w-3 h-3 text-[var(--secondary)]" /> Sleep</p>
          <p className="text-2xl font-semibold tabular-nums">{sleepHours} hrs</p>
        </Card>
        <Card className="p-4 space-y-1">
          <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1"><Dumbbell className="w-3 h-3 text-[var(--accent)]" /> Workouts logged</p>
          <p className="text-2xl font-semibold tabular-nums">{data.healthLogs.filter((h) => h.workout.length > 0).length}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-medium">Daily Check-In — {selectedDate}</h3>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={isRestDay} onChange={(e) => setIsRestDay(e.target.checked)} className="accent-[var(--accent)]" />
              Rest &amp; recovery day
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Weight (kg)"><Input type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder="45.0" /></Field>
            <Field label="Water (L)"><Input type="number" step="0.25" value={waterLiters} onChange={(e) => setWaterLiters(e.target.value)} /></Field>
            <Field label="Sleep (hrs)"><Input type="number" step="0.5" value={sleepHours} onChange={(e) => setSleepHours(e.target.value)} /></Field>
            <Field label="Energy (1–10)"><Input type="number" min="1" max="10" value={energyLevel} onChange={(e) => setEnergyLevel(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <Field label="Bedtime"><Input type="time" value={bedtime} onChange={(e) => setBedtime(e.target.value)} /></Field>
            <Field label="Wake time"><Input type="time" value={waketime} onChange={(e) => setWaketime(e.target.value)} /></Field>
            <Field label="Chest (cm)"><Input type="number" step="0.1" value={chestCm} onChange={(e) => setChestCm(e.target.value)} /></Field>
            <Field label="Waist (cm)"><Input type="number" step="0.1" value={waistCm} onChange={(e) => setWaistCm(e.target.value)} /></Field>
            <Field label="Arms (cm)"><Input type="number" step="0.1" value={armsCm} onChange={(e) => setArmsCm(e.target.value)} /></Field>
          </div>
          <Field label="Notes"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="How did your body feel today?" /></Field>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--accent)] cursor-pointer hover:underline">
              <Camera className="w-4 h-4" /> Upload private transformation photo
              <input type="file" accept="image/*" className="hidden" onChange={uploadPhoto} />
            </label>
            <Button variant="primary" onClick={() => saveDay()}>Save check-in</Button>
          </div>
          {existing?.photoDataUrl && (
            <img src={existing.photoDataUrl} alt="Private progress" className="w-36 h-44 object-cover rounded-xl border border-[var(--border)]" />
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <h3 className="font-editorial text-lg font-medium">Weight Progress</h3>
          {weightSeries.length < 2 ? (
            <p className="text-xs text-[var(--text-muted)] py-10 text-center">
              Log weights over time to visualize your steady trend.
            </p>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightSeries}>
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={32} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', fontSize: '12px' }} />
                  <Line type="monotone" dataKey="weight" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            No medical advice or extreme targets — steady meals, sleep, and gradual movement build lasting strength.
          </p>
        </Card>
      </div>

      {/* Workout & Vegetarian Meals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-6 space-y-4">
          <h3 className="font-editorial text-lg font-medium">Workout Plan &amp; Sets</h3>
          <div className="flex gap-2">
            <Input value={exName} onChange={(e) => setExName(e.target.value)} placeholder="Exercise (e.g. Push-ups)" className="flex-1" />
            <Input type="number" value={exSets} onChange={(e) => setExSets(e.target.value)} className="w-16" placeholder="Sets" />
            <Input value={exReps} onChange={(e) => setExReps(e.target.value)} className="w-20" placeholder="Reps" />
            <Button
              variant="secondary"
              onClick={() => {
                if (!exName.trim()) return;
                const next = [...workout, { id: uid('ex'), name: exName.trim(), sets: Number(exSets) || 3, reps: exReps }];
                setWorkout(next);
                setExName('');
                void saveDay({ workout: next });
              }}
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <ul className="space-y-2">
            {workout.map((w) => (
              <li key={w.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[var(--surface-2)]/60">
                <span><strong>{w.name}</strong> · {w.sets} × {w.reps}</span>
                <Button variant="ghost" size="icon" onClick={() => {
                  const next = workout.filter((x) => x.id !== w.id);
                  setWorkout(next);
                  void saveDay({ workout: next });
                }}>
                  <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                </Button>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-medium">Vegetarian Meals</h3>
            <Badge tone="accent">Vegetarian</Badge>
          </div>
          <div className="flex gap-2">
            <Select value={mealSlot} onChange={(e) => setMealSlot(e.target.value as MealEntry['slot'])} className="w-32">
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch">Lunch</option>
              <option value="Snack">Snack</option>
              <option value="Dinner">Dinner</option>
            </Select>
            <Input value={mealDesc} onChange={(e) => setMealDesc(e.target.value)} placeholder="e.g. Paneer, dal, roti & salad" className="flex-1" />
            <Button
              variant="secondary"
              onClick={() => {
                if (!mealDesc.trim()) return;
                const next = [...meals, { id: uid('ml'), slot: mealSlot, description: mealDesc.trim() }];
                setMeals(next);
                setMealDesc('');
                void saveDay({ meals: next });
              }}
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <ul className="space-y-2">
            {meals.map((m) => (
              <li key={m.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[var(--surface-2)]/60">
                <span><Badge tone="outline" className="mr-2">{m.slot}</Badge>{m.description}</span>
                <Button variant="ghost" size="icon" onClick={() => {
                  const next = meals.filter((x) => x.id !== m.id);
                  setMeals(next);
                  void saveDay({ meals: next });
                }}>
                  <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
};
