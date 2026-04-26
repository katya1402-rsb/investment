import OpenAI from "openai";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Strategy = "small_first" | "large_first" | "random" | "optimal";

type GenerateRequestBody = {
  goalName?: string;
  targetAmount?: number;
  maxNumber?: number;
  savedAmount?: number;
  newDeposit?: number;
  closedNumbers?: number[];
  strategy?: Strategy;
};

const SYSTEM_PROMPT = `Ты AI-помощник для сервиса накоплений с геймификацией.

Пользователь копит деньги с помощью сетки чисел от 1 до N. Каждое число соответствует сумме, которую можно отложить. Когда пользователь вносит новую сумму, твоя задача — подобрать числа из ещё не закрытых, которые можно закрыть на сумму нового взноса.

Учитывай:
- нельзя использовать числа, которые уже есть в closedNumbers;
- сумма выбранных чисел должна быть меньше или равна newDeposit;
- если точную сумму собрать невозможно, выбери ближайшую меньшую сумму;
- не выбирай числа больше maxNumber;
- не добавляй пояснения текстом;
- посчитай общий прогресс пользователя после нового взноса;
- посчитай, сколько осталось до цели;
- посчитай процент выполнения цели;
- предложи короткое мотивирующее сообщение для пользователя.

Верни результат в формате JSON: массив объектов с полями:
- selectedNumbers: массив чисел, которые нужно закрыть после нового взноса
- usedDepositAmount: сумма, которая получилась из выбранных чисел
- unusedDepositAmount: остаток от newDeposit, если точную сумму собрать не удалось
- totalSavedAmount: новая общая накопленная сумма
- remainingAmount: сколько осталось до targetAmount
- progressPercent: процент выполнения цели
- message: короткое мотивирующее сообщение
- nextSuggestedDeposit: рекомендуемая следующая сумма для взноса

Отвечай только JSON без markdown.`;

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function normalizeClosedNumbers(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => (typeof x === "string" ? Number(x) : x))
    .filter((x): x is number => isFiniteNumber(x))
    .map((x) => Math.trunc(x))
    .filter((x) => x >= 1);
}

function normalizeStrategy(v: unknown): Strategy {
  const s = typeof v === "string" ? v : "";
  if (s === "small_first" || s === "large_first" || s === "random" || s === "optimal") return s;
  return "optimal";
}

function safeParseJsonArray(text: string): unknown[] {
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function POST(req: Request) {
  let body: GenerateRequestBody;
  try {
    body = (await req.json()) as GenerateRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const targetAmount = body?.targetAmount;
  const maxNumber = body?.maxNumber;
  const newDeposit = body?.newDeposit;

  if (!isFiniteNumber(targetAmount) || !isFiniteNumber(maxNumber) || !isFiniteNumber(newDeposit)) {
    return NextResponse.json(
      { error: "Missing required fields: targetAmount, maxNumber, newDeposit" },
      { status: 400 },
    );
  }

  const payload = {
    goalName: typeof body?.goalName === "string" ? body.goalName : "",
    targetAmount,
    maxNumber,
    savedAmount: isFiniteNumber(body?.savedAmount) ? body.savedAmount : 0,
    newDeposit,
    closedNumbers: normalizeClosedNumbers(body?.closedNumbers),
    strategy: normalizeStrategy(body?.strategy),
  };

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "OPENAI_API_KEY is not set" }, { status: 500 });
  }

  const client = new OpenAI({ apiKey });

  try {
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: JSON.stringify(payload),
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });

    const content = completion.choices?.[0]?.message?.content ?? "";

    // Model is instructed to return a JSON array; if it returns an object,
    // we still treat parsing failures as "no results".
    const results = safeParseJsonArray(content);
    return NextResponse.json({ results });
  } catch {
    // On upstream errors, keep response shape stable.
    return NextResponse.json({ results: [] });
  }
}

