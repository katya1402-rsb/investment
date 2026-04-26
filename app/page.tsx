"use client";

import { useMemo, useState } from "react";

type Strategy = "optimal" | "small_first" | "large_first" | "random";

type GenerateResult = {
  selectedNumbers: number[];
  usedDepositAmount: number;
  unusedDepositAmount: number;
  totalSavedAmount: number;
  remainingAmount: number;
  progressPercent: number;
  message: string;
  nextSuggestedDeposit: number;
};

function formatMoney(value: number) {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("ru-RU").format(value);
}

function parseClosedNumbers(input: string): number[] {
  if (!input.trim()) return [];
  const parts = input
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const nums = parts
    .map((p) => Number(p))
    .filter((n) => Number.isFinite(n))
    .map((n) => Math.trunc(n))
    .filter((n) => n >= 1);

  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

function InputLabel({ children }: { children: React.ReactNode }) {
  return <div className="text-sm font-medium text-zinc-900">{children}</div>;
}

function FieldHint({ children }: { children: React.ReactNode }) {
  return <div className="text-xs text-zinc-500">{children}</div>;
}

export default function Page() {
  const [goalName, setGoalName] = useState("");
  const [targetAmount, setTargetAmount] = useState<string>("");
  const [maxNumber, setMaxNumber] = useState<string>("");
  const [savedAmount, setSavedAmount] = useState<string>("");
  const [newDeposit, setNewDeposit] = useState<string>("");
  const [closedNumbersText, setClosedNumbersText] = useState("");
  const [strategy, setStrategy] = useState<Strategy>("optimal");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [results, setResults] = useState<GenerateResult[]>([]);

  const closedNumbers = useMemo(() => parseClosedNumbers(closedNumbersText), [closedNumbersText]);

  const selectedNumbersUnion = useMemo(() => {
    const all = new Set<number>();
    for (const r of results) {
      for (const n of r.selectedNumbers ?? []) all.add(n);
    }
    return all;
  }, [results]);

  const maxNumberValue = useMemo(() => {
    const n = Number(maxNumber);
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  }, [maxNumber]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResults([]);

    const trimmedGoal = goalName.trim();
    if (!trimmedGoal) {
      setError("Пожалуйста, укажите название цели.");
      return;
    }

    const target = Number(targetAmount);
    if (!Number.isFinite(target) || target < 1) {
      setError("Пожалуйста, укажите желаемую сумму (число больше 0).");
      return;
    }

    const maxN = Number(maxNumber);
    if (!Number.isFinite(maxN) || maxN < 1) {
      setError("Пожалуйста, укажите максимальное число в сетке (число больше 0).");
      return;
    }

    const deposit = Number(newDeposit);
    if (!Number.isFinite(deposit) || deposit < 1) {
      setError("Пожалуйста, укажите новый взнос (число больше 0).");
      return;
    }

    const saved = savedAmount.trim() ? Number(savedAmount) : 0;
    if (!Number.isFinite(saved) || saved < 0) {
      setError("Поле «уже накоплено» должно быть числом (0 или больше).");
      return;
    }

    const payload = {
      goalName: trimmedGoal,
      targetAmount: target,
      maxNumber: Math.trunc(maxN),
      savedAmount: saved,
      newDeposit: deposit,
      closedNumbers,
      strategy,
    };

    setLoading(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { results?: GenerateResult[]; error?: string };
      if (!res.ok) {
        setError(data?.error || "Не удалось выполнить расчёт. Попробуйте ещё раз.");
        return;
      }

      setResults(Array.isArray(data?.results) ? data.results : []);
    } catch {
      setError("Не удалось выполнить запрос. Проверьте соединение и попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  }

  const gridNumbers = useMemo(() => {
    const n = maxNumberValue;
    if (n <= 0) return [];
    return Array.from({ length: n }, (_, i) => i + 1);
  }, [maxNumberValue]);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Накопления с геймификацией
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
            Вы выбираете цель и сетку чисел от 1 до N. Каждый взнос закрывает несколько ещё не закрытых
            чисел — так прогресс становится наглядным и мотивирующим.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold">Параметры</h2>
            <form onSubmit={onSubmit} className="mt-4 space-y-4">
              <div className="space-y-1">
                <InputLabel>Название цели</InputLabel>
                <input
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="Например: поездка в Италию"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-zinc-400"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <InputLabel>Желаемая сумма</InputLabel>
                  <input
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    type="number"
                    inputMode="numeric"
                    placeholder="Например: 100000"
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-zinc-400"
                  />
                </div>
                <div className="space-y-1">
                  <InputLabel>Максимальное число (N)</InputLabel>
                  <input
                    value={maxNumber}
                    onChange={(e) => setMaxNumber(e.target.value)}
                    type="number"
                    inputMode="numeric"
                    placeholder="Например: 365"
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-zinc-400"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <InputLabel>Уже накоплено</InputLabel>
                  <input
                    value={savedAmount}
                    onChange={(e) => setSavedAmount(e.target.value)}
                    type="number"
                    inputMode="numeric"
                    placeholder="Например: 15000"
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-zinc-400"
                  />
                  <FieldHint>Можно оставить пустым — тогда считаем 0.</FieldHint>
                </div>
                <div className="space-y-1">
                  <InputLabel>Новый взнос</InputLabel>
                  <input
                    value={newDeposit}
                    onChange={(e) => setNewDeposit(e.target.value)}
                    type="number"
                    inputMode="numeric"
                    placeholder="Например: 3000"
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-zinc-400"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <InputLabel>Уже закрытые числа</InputLabel>
                <input
                  value={closedNumbersText}
                  onChange={(e) => setClosedNumbersText(e.target.value)}
                  type="text"
                  placeholder="Например: 1, 2, 5, 10"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-zinc-400"
                />
                <FieldHint>Мы преобразуем строку в массив чисел: {`[${closedNumbers.join(", ")}]`}</FieldHint>
              </div>

              <div className="space-y-1">
                <InputLabel>Стратегия подбора чисел</InputLabel>
                <select
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value as Strategy)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-zinc-400"
                >
                  <option value="optimal">Оптимально</option>
                  <option value="small_first">Сначала маленькие числа</option>
                  <option value="large_first">Сначала большие числа</option>
                  <option value="random">Случайная комбинация</option>
                </select>
              </div>

              {error ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
              >
                Рассчитать прогресс
              </button>

              {loading ? (
                <div className="text-sm text-zinc-600">Считаем, какие числа можно закрыть...</div>
              ) : null}
            </form>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold">Результат</h2>
            {results.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-600">
                Здесь появятся карточки с результатами после расчёта.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {results.map((r, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4"
                  >
                    <div className="text-sm font-medium text-zinc-900">{r.message}</div>

                    <div className="mt-3 grid gap-2 text-sm text-zinc-700 sm:grid-cols-2">
                      <div>
                        <span className="font-medium">Прогресс:</span>{" "}
                        Накоплено: {formatMoney(r.totalSavedAmount)} из {formatMoney(Number(targetAmount) || 0)}
                      </div>
                      <div>
                        <span className="font-medium">Выполнено:</span> {Math.round(r.progressPercent)}%
                      </div>
                      <div>
                        <span className="font-medium">Осталось до цели:</span> {formatMoney(r.remainingAmount)}
                      </div>
                      <div>
                        <span className="font-medium">Этот взнос закрыл:</span> {formatMoney(r.usedDepositAmount)}
                      </div>
                      <div>
                        <span className="font-medium">Неиспользованный остаток:</span>{" "}
                        {formatMoney(r.unusedDepositAmount)}
                      </div>
                      <div>
                        <span className="font-medium">Следующий рекомендуемый взнос:</span>{" "}
                        {formatMoney(r.nextSuggestedDeposit)}
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="text-xs font-medium text-zinc-600">Закрытые числа этим взносом</div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(r.selectedNumbers ?? []).length === 0 ? (
                          <span className="text-sm text-zinc-500">Ничего не удалось закрыть.</span>
                        ) : (
                          (r.selectedNumbers ?? []).map((n) => (
                            <span
                              key={n}
                              className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-700"
                            >
                              {n}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold">Игровая сетка</h2>
              <p className="mt-1 text-sm text-zinc-600">
                Закрытые числа затемнены и зачёркнуты. Новые закрытые числа выделены чуть ярче.
              </p>
            </div>
            <div className="text-xs text-zinc-500">
              {maxNumberValue > 0 ? `Чисел в сетке: ${maxNumberValue}` : "Укажите N, чтобы увидеть сетку."}
            </div>
          </div>

          {gridNumbers.length === 0 ? null : (
            <div className="mt-4">
              <div className="grid grid-cols-8 gap-2 sm:grid-cols-10 md:grid-cols-12 lg:grid-cols-16">
                {gridNumbers.map((n) => {
                  const isClosed = closedNumbers.includes(n);
                  const isNew = selectedNumbersUnion.has(n);
                  const closedStyle = isNew
                    ? "bg-zinc-800 text-white border-zinc-800 line-through"
                    : "bg-zinc-200 text-zinc-600 border-zinc-200 line-through";
                  const openStyle = "bg-white text-zinc-800 border-zinc-200";

                  return (
                    <div
                      key={n}
                      className={[
                        "aspect-square select-none rounded-lg border text-[11px] font-medium",
                        "flex items-center justify-center",
                        isClosed || isNew ? closedStyle : openStyle,
                      ].join(" ")}
                      title={isNew ? "Новые закрытые числа" : isClosed ? "Уже закрыто" : "Открыто"}
                    >
                      {n}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
