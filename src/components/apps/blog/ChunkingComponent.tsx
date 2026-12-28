import type { JSX } from 'preact'
import * as React from 'preact/compat'
import { useState } from 'preact/hooks'

type Strategy = 'fixed' | 'heading'
type Chunk = { start: number; end: number }
type Tone = 'good' | 'bad' | 'neutral'

const QUESTION = 'How long will people wait for a pizza?'
const ANSWER =
  'Most guests accept 15 minutes for the first drink and 25 minutes for the pizza.'
const DOCUMENT = `# Restaurant customer survey
https://restaurant-survey.example/report.pdf
## Bad reviews
Owners who reply within 48 hours win back one unhappy guest in four. Say sorry, then say what you changed.
## Acceptable wait
${ANSWER}
## Delivery
Pizza goes soft after 20 minutes in a closed box. Boxes with air holes keep it crisp for 10 minutes more.`

const ANSWER_START = DOCUMENT.indexOf(ANSWER)
const ANSWER_END = ANSWER_START + ANSWER.length
const FOCUSED_SHARE = 55

const STRATEGIES: { id: Strategy; label: string }[] = [
  { id: 'fixed', label: 'Fixed size' },
  { id: 'heading', label: 'By heading' },
]

const CHUNK_COLORS = [
  {
    text: 'bg-amber-100 dark:bg-amber-400/20',
    solid: 'bg-amber-300 text-amber-950 dark:bg-amber-400',
  },
  {
    text: 'bg-sky-100 dark:bg-sky-400/20',
    solid: 'bg-sky-300 text-sky-950 dark:bg-sky-400',
  },
]
const OVERLAP_COLOR = 'bg-violet-200 dark:bg-violet-400/40'

const TONES: Record<Tone, { box: string; icon: string; path: string }> = {
  good: {
    box: 'border-green-500 bg-green-50 dark:bg-green-500/10',
    icon: 'text-green-600 dark:text-green-400',
    path: 'm6 10.5 2.8 2.8L14 7.5',
  },
  bad: {
    box: 'border-red-500 bg-red-50 dark:bg-red-500/10',
    icon: 'text-red-600 dark:text-red-400',
    path: 'm7 7 6 6m0-6-6 6',
  },
  neutral: {
    box: 'border-amber-500 bg-amber-50 dark:bg-amber-500/10',
    icon: 'text-amber-600 dark:text-amber-400',
    path: 'M10 5.5v5m0 3.5v.01',
  },
}

const LABEL_CLASS =
  'text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400'

function chunkBySize(size: number, overlap: number): Chunk[] {
  const chunks: Chunk[] = []
  let start = 0

  while (true) {
    const end = Math.min(DOCUMENT.length, start + size)
    chunks.push({ start, end })
    if (end === DOCUMENT.length) return chunks
    start += size - overlap
  }
}

function chunkByHeading(): Chunk[] {
  const headings = [...DOCUMENT.matchAll(/^## /gm)].map(match => match.index)

  // The title has no content of its own, so it stays with the first section
  return headings.map((start, i) => ({
    start: i === 0 ? 0 : start,
    end: headings[i + 1] ?? DOCUMENT.length,
  }))
}

function getSegments(chunks: Chunk[]) {
  const boundaries = [
    ...new Set([
      ANSWER_START,
      ANSWER_END,
      ...chunks.flatMap(({ start, end }) => [start, end]),
    ]),
  ].sort((a, b) => a - b)

  return boundaries.slice(0, -1).map((start, i) => {
    const end = boundaries[i + 1]
    const owners = chunks.flatMap((chunk, index) =>
      chunk.start <= start && chunk.end >= end ? [index] : [],
    )

    return {
      start,
      text: DOCUMENT.slice(start, end),
      isAnswer: start >= ANSWER_START && end <= ANSWER_END,
      startingChunk: chunks.findIndex(chunk => chunk.start === start),
      color:
        owners.length > 1 ? OVERLAP_COLOR : CHUNK_COLORS[owners[0] % 2].text,
    }
  })
}

function getVerdict(chunks: Chunk[]): {
  tone: Tone
  title: string
  detail: string
} {
  const fullIndex = chunks.findIndex(
    ({ start, end }) => start <= ANSWER_START && end >= ANSWER_END,
  )

  if (fullIndex === -1) {
    const parts = chunks.flatMap(({ start, end }, i) =>
      start < ANSWER_END && end > ANSWER_START ? [i + 1] : [],
    )
    return {
      tone: 'bad',
      title: 'The answer is cut',
      detail: `It is split across chunks ${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}, so no single chunk can answer the question.`,
    }
  }

  const { start, end } = chunks[fullIndex]
  const share = Math.round((ANSWER.length / (end - start)) * 100)
  const holds = `Chunk ${fullIndex + 1} holds the full answer, which makes up ${share}% of its text.`

  return share >= FOCUSED_SHARE
    ? { tone: 'good', title: 'A focused chunk', detail: holds }
    : {
        tone: 'neutral',
        title: 'The answer is diluted',
        detail: `${holds} The rest blurs the embedding and costs tokens.`,
      }
}

function Slider({
  label,
  output,
  onChange,
  ...input
}: {
  label: string
  output: string
  value: number
  min: number
  max: number
  step: number
  disabled: boolean
  onChange: (value: number) => void
}): JSX.Element {
  return (
    <label
      class={`flex min-w-48 flex-1 flex-col gap-2 ${input.disabled ? 'opacity-50' : ''}`}
    >
      <span class="flex justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
        <span class="font-medium uppercase tracking-wider">{label}</span>
        <span class="tabular-nums">{input.disabled ? 'not used' : output}</span>
      </span>
      <input
        type="range"
        {...input}
        aria-valuetext={output}
        onInput={e => onChange(Number((e.target as HTMLInputElement).value))}
        class="w-full accent-blue-500"
      />
    </label>
  )
}

const toPercent = (offset: number): string =>
  `${(offset / DOCUMENT.length) * 100}%`

function ChunkMap({ chunks }: { chunks: Chunk[] }): JSX.Element {
  return (
    <div aria-hidden="true">
      <div class="relative h-14">
        <span
          class="absolute inset-y-0 rounded border-2 border-dashed border-gray-500 dark:border-white"
          style={{
            left: toPercent(ANSWER_START),
            width: toPercent(ANSWER.length),
          }}
        />
        {chunks.map(({ start, end }, i) => (
          <span
            key={start}
            class="absolute h-5 px-px"
            style={{
              left: toPercent(start),
              width: toPercent(end - start),
              // Two lanes are enough: overlap is capped at 50%
              top: i % 2 === 0 ? '0.375rem' : '1.875rem',
            }}
          >
            <span
              class={`flex h-full items-center justify-center rounded text-xs font-bold ${CHUNK_COLORS[i % 2].solid}`}
            >
              {i + 1}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

export default function ChunkingComponent(): JSX.Element {
  const [strategy, setStrategy] = useState<Strategy>('fixed')
  const [size, setSize] = useState(120)
  const [overlapPercent, setOverlapPercent] = useState(0)

  const isFixed = strategy === 'fixed'
  const overlap = Math.round((size * overlapPercent) / 100)
  const chunks = isFixed ? chunkBySize(size, overlap) : chunkByHeading()
  const verdict = getVerdict(chunks)

  const tone = TONES[verdict.tone]

  return (
    <section
      aria-label="Chunking demo"
      class="not-prose my-8 overflow-hidden rounded-xl bg-white text-gray-900 shadow-lg dark:bg-gray-800 dark:text-white"
    >
      <div class="space-y-5 p-4 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <p>
            <span class={`block ${LABEL_CLASS}`}>Question</span>
            <span class="text-lg font-semibold">{QUESTION}</span>
          </p>
          <fieldset class="flex rounded-lg bg-gray-100 p-1 dark:bg-gray-900">
            <legend class="sr-only">Chunking strategy</legend>
            {STRATEGIES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={strategy === id}
                onClick={() => setStrategy(id)}
                class={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  strategy === id
                    ? 'bg-mainYellow text-black shadow-sm'
                    : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </fieldset>
        </div>

        <div class="flex flex-wrap gap-x-8 gap-y-4">
          <Slider
            label="Chunk size"
            output={`${size} characters`}
            value={size}
            min={60}
            max={460}
            step={10}
            disabled={!isFixed}
            onChange={setSize}
          />
          <Slider
            label="Overlap"
            output={`${overlapPercent}% (${overlap} characters)`}
            value={overlapPercent}
            min={0}
            max={50}
            step={5}
            disabled={!isFixed}
            onChange={setOverlapPercent}
          />
        </div>
      </div>

      <div class="space-y-5 border-y border-gray-200 bg-gray-50 p-4 sm:p-6 dark:border-gray-700 dark:bg-gray-900">
        <div>
          <p class="mb-2 flex flex-wrap justify-between gap-x-4 gap-y-1">
            <span class={LABEL_CLASS}>
              {chunks.length} {chunks.length > 1 ? 'chunks' : 'chunk'}
            </span>
            <span class="flex gap-4 text-xs text-gray-600 dark:text-gray-300">
              <span class="flex items-center gap-1.5">
                <span class="h-3 w-4 rounded-sm border-2 border-dashed border-gray-500 dark:border-white" />
                Answer
              </span>
              <span class="flex items-center gap-1.5">
                <span class={`h-3 w-4 rounded-sm ${OVERLAP_COLOR}`} />
                Overlap
              </span>
            </span>
          </p>
          <ChunkMap chunks={chunks} />
        </div>

        <div class="whitespace-pre-wrap font-mono text-[13px] leading-7 [overflow-wrap:anywhere]">
          {getSegments(chunks).map(
            ({ start, text, isAnswer, startingChunk, color }) => (
              <React.Fragment key={start}>
                {startingChunk !== -1 && (
                  <span
                    class={`mx-0.5 inline-flex h-5 min-w-5 select-none items-center justify-center rounded px-1 align-middle font-sans text-xs font-bold ${CHUNK_COLORS[startingChunk % 2].solid}`}
                  >
                    {startingChunk + 1}
                  </span>
                )}
                <span
                  class={`rounded-sm box-decoration-clone py-0.5 ${color} ${isAnswer ? 'font-bold' : ''}`}
                >
                  {text}
                </span>
              </React.Fragment>
            ),
          )}
        </div>
      </div>

      <div
        role="status"
        class={`flex gap-3 border-l-4 p-4 sm:min-h-24 sm:px-6 ${tone.box}`}
      >
        <svg
          viewBox="0 0 20 20"
          class={`mt-0.5 h-5 w-5 shrink-0 ${tone.icon}`}
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="9" />
          <path d={tone.path} />
        </svg>
        <p class="text-sm">
          <strong class="block text-base">{verdict.title}</strong>
          {verdict.detail}
        </p>
      </div>
    </section>
  )
}
