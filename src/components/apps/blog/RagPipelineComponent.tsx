import type { JSX } from 'preact'
// biome-ignore lint/correctness/noUnusedImports: Needed for JSX types
import * as React from 'preact/compat'
import { useEffect, useRef, useState } from 'preact/hooks'

type Pipeline = 'indexing' | 'query'
type NodeId =
  | 'docs'
  | 'chunks'
  | 'vectors'
  | 'db'
  | 'question'
  | 'questionVector'
  | 'prompt'
  | 'model'
  | 'answer'

interface Step {
  pipeline: Pipeline
  nodes: NodeId[]
  edges: string[]
  /** Edges are travelled one after the other instead of all at once */
  sequential?: boolean
  title: string
  text: string
  sample: string
}

const VIEWBOX_WIDTH = 960
const STEP_DURATION = 4200
const TRAVEL_DURATION = 800

const QUESTION = 'How long will people wait for a pizza?'
const PASSAGE =
  'Most guests accept 15 minutes for the first drink and 25 minutes for the pizza.'

const EDGES = {
  docsToChunks: 'M132 78H224',
  chunksToVectors: 'M312 78H404',
  vectorsToDb: 'M492 78H594',
  questionToVector: 'M132 258H224',
  vectorToDb: 'M312 252C470 236 500 150 600 104',
  dbToPrompt: 'M640 148V206',
  questionToPrompt: 'M90 322v8a10 10 0 0010 10h530a10 10 0 0010-10v-8',
  promptToModel: 'M676 258H722',
  modelToAnswer: 'M808 258H846',
}

const STEPS: Step[] = [
  {
    pipeline: 'indexing',
    nodes: ['docs'],
    edges: [],
    title: 'Crawl the websites',
    text: 'Indexing starts with the crawl: HTML pages, PDFs and images. Each file is turned into clean text.',
    sample: `paris-pizza-guide.example/reviews-11th
  HTML page, menus and footer removed

restaurant-survey.example/report.pdf
  PDF, text extracted

chez-nino.example/menu.jpg
  image, text read with OCR`,
  },
  {
    pipeline: 'indexing',
    nodes: ['chunks'],
    edges: [EDGES.docsToChunks],
    title: 'Split them into chunks',
    text: 'Each chunk should hold one idea, so it can be found and used on its own.',
    sample: `id: "customer-survey.md#1"
heading: "Restaurant customer survey > Acceptable wait"
text: "${PASSAGE}"`,
  },
  {
    pipeline: 'indexing',
    nodes: ['vectors'],
    edges: [EDGES.chunksToVectors],
    title: 'Embed each chunk',
    text: 'The embedding model turns text into 384 numbers that represent its meaning.',
    sample: `embed("Restaurant customer survey > Acceptable wait...")

[-0.03, 0.02, -0.03, 0.04, -0.07, 0.03, ... 378 more]`,
  },
  {
    pipeline: 'indexing',
    nodes: ['db'],
    edges: [EDGES.vectorsToDb],
    title: 'Store them',
    text: 'Save the vector with its text and metadata. Indexing ends here, and no user is waiting.',
    sample: `id                | vector     | audience
------------------+------------+---------
customer-survey#0 | [384 nums] | public
customer-survey#1 | [384 nums] | public
staff...          | [384 nums] | staff`,
  },
  {
    pipeline: 'query',
    nodes: ['question'],
    edges: [],
    title: 'A question arrives',
    text: 'Now the query pipeline starts. This part runs on every request.',
    sample: QUESTION,
  },
  {
    pipeline: 'query',
    nodes: ['questionVector'],
    edges: [EDGES.questionToVector],
    title: 'Embed the question',
    text: 'Use the same model as before, so both vectors live in the same space.',
    sample: `embed("${QUESTION}")

[-0.05, 0.03, -0.01, 0.08, -0.09, -0.03, ... 378 more]`,
  },
  {
    pipeline: 'query',
    nodes: ['db'],
    edges: [EDGES.vectorToDb],
    title: 'Find the nearest chunks',
    text: 'The database compares vectors and returns the closest matches. This is the R in RAG.',
    sample: `0.796  customer-survey.md#1
       Restaurant customer survey > Acceptable wait
0.651  review-study.md#1
       Review study > Complaints about pizzerias
0.601  customer-survey.md#2
       Restaurant customer survey > Delivery`,
  },
  {
    pipeline: 'query',
    nodes: ['prompt'],
    edges: [EDGES.dbToPrompt, EDGES.questionToPrompt],
    title: 'Build the prompt',
    text: 'Combine rules, the retrieved text and the original question. This is the A, for augmented.',
    sample: `Use only the passages. Cite their ids.

<passage id="customer-survey.md#1">
${PASSAGE}
</passage>
...
Question: ${QUESTION}`,
  },
  {
    pipeline: 'query',
    nodes: ['model', 'answer'],
    edges: [EDGES.promptToModel, EDGES.modelToAnswer],
    sequential: true,
    title: 'Generate the answer',
    text: 'The model reads the passages and writes a sourced reply. This is the G, for generation.',
    sample:
      'Most guests accept 25 minutes for the pizza, and 15 minutes for the first drink. [customer-survey.md#1]',
  },
]

const SEGMENT_COLOR: Record<Pipeline, string> = {
  indexing: 'bg-orange-400',
  query: 'bg-blue-400',
}

const INK = 'stroke-gray-900 dark:stroke-gray-100'
const PAPER = 'fill-white dark:fill-gray-900'
const MUTED = 'stroke-gray-300 dark:stroke-gray-500'
const ORANGE_TINT = 'fill-orange-100 dark:fill-orange-900'

function VectorIcon({ color }: { color: string }): JSX.Element {
  return (
    <g class={color}>
      <rect
        x="6"
        y="6"
        width="60"
        height="60"
        rx="10"
        class={`${PAPER} ${INK}`}
      />
      <path d="M18 55V16M18 55h40M18 55 48 38" class={MUTED} />
      <circle
        cx="49"
        cy="37"
        r="4.5"
        class="fill-gray-300 dark:fill-gray-500"
      />
      <path d="M18 55 37 21" stroke="currentColor" stroke-width="3.6" />
      <circle cx="38" cy="20" r="5.5" fill="currentColor" />
    </g>
  )
}

const NODES: {
  id: NodeId
  x: number
  y: number
  label: string
  icon: JSX.Element
}[] = [
  {
    id: 'docs',
    x: 90,
    y: 78,
    label: 'Documents',
    icon: (
      <>
        <rect
          x="20"
          y="8"
          width="34"
          height="46"
          rx="4"
          class="fill-orange-200 dark:fill-orange-800"
        />
        <path
          d="M18 16h20l12 12v32a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V20a4 4 0 0 1 4-4z"
          class={`${PAPER} ${INK}`}
        />
        <path d="M38 16v9a3 3 0 0 0 3 3h9" class={`${ORANGE_TINT} ${INK}`} />
        <path d="M21 28h10" class="stroke-orange-500" stroke-width="3.4" />
        <path d="M21 38h22M21 46h22M21 54h13" class={MUTED} />
      </>
    ),
  },
  {
    id: 'chunks',
    x: 270,
    y: 78,
    label: 'Chunks',
    icon: (
      <>
        <rect
          x="8"
          y="7"
          width="46"
          height="16"
          rx="4"
          class={`${ORANGE_TINT} ${INK}`}
        />
        <rect
          x="13"
          y="28"
          width="46"
          height="16"
          rx="4"
          class={`${PAPER} ${INK}`}
        />
        <rect
          x="18"
          y="49"
          width="46"
          height="16"
          rx="4"
          class={`${ORANGE_TINT} ${INK}`}
        />
        <path
          d="M16 15h26M21 36h30M26 57h20"
          class="stroke-orange-500"
          stroke-width="3.2"
        />
      </>
    ),
  },
  {
    id: 'vectors',
    x: 450,
    y: 78,
    label: 'Vectors',
    icon: <VectorIcon color="text-orange-500" />,
  },
  {
    id: 'db',
    x: 640,
    y: 78,
    label: 'Vector database',
    icon: (
      <>
        <path
          d="M10 17v38c0 5.5 11.6 10 26 10s26-4.5 26-10V17z"
          class={`${ORANGE_TINT} ${INK}`}
        />
        <ellipse cx="36" cy="17" rx="26" ry="10" class={`${PAPER} ${INK}`} />
        <path
          d="M10 30c0 5.5 11.6 10 26 10s26-4.5 26-10M10 43c0 5.5 11.6 10 26 10s26-4.5 26-10"
          class={INK}
        />
        <path
          d="M24 46.5h.01M36 48h.01M48 46.5h.01M24 33.500h.01M36 35h.01M48 33.500h.01"
          class="stroke-orange-500"
          stroke-width="5.6"
        />
      </>
    ),
  },
  {
    id: 'question',
    x: 90,
    y: 258,
    label: 'Question',
    icon: (
      <>
        <path
          d="M16 9h40a9 9 0 0 1 9 9v24a9 9 0 0 1-9 9H34L20 64V51h-4a9 9 0 0 1-9-9V18a9 9 0 0 1 9-9z"
          class={`fill-blue-100 dark:fill-blue-900 ${INK}`}
        />
        <path
          d="M29 24.5c0-9 14.5-8.5 14.5 0 0 5-7.3 5.3-7.3 10.500M36.2 42.500h.01"
          class="stroke-blue-500 dark:stroke-blue-300"
          stroke-width="4.5"
        />
      </>
    ),
  },
  {
    id: 'questionVector',
    x: 270,
    y: 258,
    label: 'Question vector',
    icon: <VectorIcon color="text-blue-500" />,
  },
  {
    id: 'prompt',
    x: 640,
    y: 258,
    label: 'Prompt',
    icon: (
      <>
        <rect
          x="10"
          y="6"
          width="52"
          height="60"
          rx="7"
          class={`${PAPER} ${INK}`}
        />
        <rect
          x="17"
          y="13"
          width="38"
          height="9"
          rx="3"
          class="fill-gray-200 dark:fill-gray-600"
        />
        <rect
          x="17"
          y="26"
          width="38"
          height="8"
          rx="3"
          class="fill-orange-300 dark:fill-orange-500"
        />
        <rect
          x="17"
          y="37"
          width="38"
          height="8"
          rx="3"
          class="fill-orange-300 dark:fill-orange-500"
        />
        <rect
          x="17"
          y="50"
          width="38"
          height="9"
          rx="3"
          class="fill-blue-300 dark:fill-blue-500"
        />
      </>
    ),
  },
  {
    id: 'model',
    x: 765,
    y: 258,
    label: 'Model',
    icon: (
      <>
        <path
          d="M24 14V6M36 14V6M48 14V6M24 66v-8M36 66v-8M48 66v-8M14 24H6M14 36H6M14 48H6M66 24h-8M66 36h-8M66 48h-8"
          class={INK}
        />
        <rect
          x="13"
          y="13"
          width="46"
          height="46"
          rx="9"
          class="fill-gray-900 dark:fill-gray-100"
        />
        <path
          d="M36 22c1.7 8.5 5.5 12.3 14 14-8.5 1.7-12.3 5.5-14 14-1.7-8.5-5.5-12.3-14-14 8.5-1.7 12.3-5.5 14-14z"
          class={PAPER}
        />
      </>
    ),
  },
  {
    id: 'answer',
    x: 890,
    y: 258,
    label: 'Answer',
    icon: (
      <>
        <path
          d="M56 9H16a9 9 0 0 0-9 9v24a9 9 0 0 0 9 9h22l14 13V51h4a9 9 0 0 0 9-9V18a9 9 0 0 0-9-9z"
          class={`fill-green-100 dark:fill-green-900 ${INK}`}
        />
        <path d="M18 23h36M18 32h22M18 41h16" class={INK} />
        <rect
          x="44"
          y="28"
          width="11"
          height="8"
          rx="2.5"
          class="fill-orange-500"
        />
      </>
    ),
  },
]

function TravellingBall({
  path,
  delay,
}: {
  path: string
  delay: number
}): JSX.Element {
  const ref = useRef<SVGCircleElement>(null)

  useEffect(() => {
    const ball = ref.current
    if (!ball || matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const track = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    track.setAttribute('d', path)
    const length = track.getTotalLength()
    const startAt = performance.now() + delay

    let frame = requestAnimationFrame(function move(now) {
      const progress = Math.min(1, (now - startAt) / TRAVEL_DURATION)
      if (progress >= 0) {
        const { x, y } = track.getPointAtLength(
          length * (1 - (1 - progress) ** 2),
        )
        ball.setAttribute('cx', String(x))
        ball.setAttribute('cy', String(y))
        ball.setAttribute('opacity', progress < 1 ? '1' : '0')
      }
      if (progress < 1) frame = requestAnimationFrame(move)
    })
    return () => cancelAnimationFrame(frame)
  }, [path, delay])

  return (
    <circle
      ref={ref}
      r="8"
      opacity="0"
      stroke-width="3"
      class="fill-mainYellow stroke-gray-900"
    />
  )
}

function Diagram({ cursor }: { cursor: number }): JSX.Element {
  const current = STEPS[cursor]
  const past = STEPS.slice(0, cursor + 1)
  const reachedNodes = new Set(past.flatMap(step => step.nodes))
  const reachedEdges = new Set(past.flatMap(step => step.edges))

  return (
    <svg
      viewBox={`0 0 ${VIEWBOX_WIDTH} 350`}
      role="img"
      aria-label="Diagram of the indexing pipeline and the query pipeline meeting at the vector database"
      class="block w-full min-w-[40rem]"
    >
      <defs>
        {(['done', 'todo'] as const).map(state => (
          <marker
            key={state}
            id={`rag-arrow-${state}`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path
              d="M1 1l8 4-8 4z"
              class={
                state === 'done'
                  ? 'fill-gray-900 dark:fill-gray-100'
                  : 'fill-gray-300 dark:fill-gray-600'
              }
            />
          </marker>
        ))}
      </defs>

      <text
        x="10"
        y="18"
        class="fill-orange-700 text-[16px] font-semibold dark:fill-orange-300"
      >
        Indexing: runs when documents change
      </text>
      <text
        x="10"
        y="196"
        class="fill-blue-700 text-[16px] font-semibold dark:fill-blue-300"
      >
        Query: runs on every question
      </text>

      {Object.entries(EDGES).map(([id, path]) => {
        const done = reachedEdges.has(path)
        return (
          <path
            key={id}
            d={path}
            fill="none"
            stroke-width="2.5"
            marker-end={`url(#rag-arrow-${done ? 'done' : 'todo'})`}
            class={`transition-colors duration-300 ${
              done ? INK : 'stroke-gray-300 dark:stroke-gray-600'
            }`}
          />
        )
      })}

      {NODES.map(({ id, x, y, label, icon }) => (
        <g
          key={id}
          class={`transition-opacity duration-300 ${
            reachedNodes.has(id) ? '' : 'opacity-35'
          }`}
        >
          <circle
            cx={x}
            cy={y}
            r="42"
            class={`fill-mainYellow/40 transition-opacity duration-300 dark:fill-mainYellow/25 ${
              current.nodes.includes(id) ? '' : 'opacity-0'
            }`}
          />
          <svg
            x={x - 28}
            y={y - 28}
            width="56"
            height="56"
            viewBox="0 0 72 72"
            fill="none"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            {icon}
          </svg>
          <text
            x={x}
            y={y + 57}
            text-anchor="middle"
            class="fill-gray-900 text-[15px] font-semibold dark:fill-gray-100"
          >
            {label}
          </text>
        </g>
      ))}

      {current.edges.map((path, index) => (
        <TravellingBall
          key={path}
          path={path}
          delay={current.sequential ? index * TRAVEL_DURATION : 0}
        />
      ))}
    </svg>
  )
}

const iconButton =
  'inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 disabled:pointer-events-none disabled:opacity-30 dark:text-gray-200 dark:hover:bg-gray-700'

export default function RagPipelineComponent(): JSX.Element {
  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const current = STEPS[cursor]
  const isLast = cursor === STEPS.length - 1

  useEffect(() => {
    if (!playing) return
    if (isLast) {
      setPlaying(false)
      return
    }
    const id = setTimeout(() => setCursor(c => c + 1), STEP_DURATION)
    return () => clearTimeout(id)
  }, [playing, cursor, isLast])

  // On small screens the diagram overflows, so follow the active node
  useEffect(() => {
    const el = scrollRef.current
    const node = NODES.find(({ id }) => id === STEPS[cursor].nodes.at(-1))
    if (!el || !node) return
    el.scrollTo({
      left: (node.x / VIEWBOX_WIDTH) * el.scrollWidth - el.clientWidth / 2,
      behavior: 'smooth',
    })
  }, [cursor])

  const goTo = (index: number): void => {
    setPlaying(false)
    setCursor(Math.max(0, Math.min(STEPS.length - 1, index)))
  }

  const togglePlay = (): void => {
    if (isLast) setCursor(0)
    setPlaying(isLast || !playing)
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowRight') goTo(cursor + 1)
    if (e.key === 'ArrowLeft') goTo(cursor - 1)
  }

  return (
    <section
      class="not-prose my-8 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800"
      aria-label="RAG pipeline demo"
      onKeyDown={onKeyDown}
    >
      <div
        ref={scrollRef}
        class="overflow-x-auto p-4 [scrollbar-width:thin] dark:[color-scheme:dark]"
      >
        <Diagram cursor={cursor} />
      </div>

      <div class="border-t border-gray-200 bg-gray-100/50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900/40">
        <div
          class="grid min-h-[20rem] content-start gap-x-6 gap-y-3 sm:min-h-[13rem] sm:grid-cols-[1fr_1.3fr]"
          aria-live="polite"
        >
          <div class="text-sm leading-relaxed text-gray-700 dark:text-gray-300">
            <strong class="block text-base text-gray-900 dark:text-white">
              {current.title}
            </strong>
            {current.text}
          </div>
          <pre class="min-w-0 self-start whitespace-pre-wrap rounded-lg bg-gray-900 px-3 py-2 font-mono text-xs leading-relaxed text-gray-100 [overflow-wrap:anywhere]">
            {current.sample}
          </pre>
        </div>

        <div class="mt-3 flex items-center gap-3">
          <div class="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goTo(cursor - 1)}
              disabled={cursor === 0}
              aria-label="Previous step"
              class={iconButton}
            >
              <svg
                viewBox="0 0 20 20"
                class="h-5 w-5"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12.7 4.3a1 1 0 0 1 0 1.4L8.4 10l4.3 4.3a1 1 0 0 1-1.4 1.4l-5-5a1 1 0 0 1 0-1.4l5-5a1 1 0 0 1 1.4 0Z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isLast ? 'Replay' : playing ? 'Pause' : 'Play'}
              class="inline-flex h-9 w-9 items-center justify-center rounded-full bg-mainYellow text-gray-900 transition-transform hover:scale-105"
            >
              <svg
                viewBox="0 0 20 20"
                class="h-4 w-4"
                fill="currentColor"
                aria-hidden="true"
              >
                {isLast ? (
                  <path d="M10 3a7 7 0 1 1-6.6 4.7 1 1 0 1 1 1.9.6A5 5 0 1 0 10 5v2L6.5 4 10 1v2Z" />
                ) : playing ? (
                  <path d="M5 3h3.5v14H5zM11.5 3H15v14h-3.5z" />
                ) : (
                  <path d="M5 2.5v15L17 10 5 2.5Z" />
                )}
              </svg>
            </button>
            <button
              type="button"
              onClick={() => goTo(cursor + 1)}
              disabled={isLast}
              aria-label="Next step"
              class={iconButton}
            >
              <svg
                viewBox="0 0 20 20"
                class="h-5 w-5"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M7.3 15.7a1 1 0 0 1 0-1.4l4.3-4.3-4.3-4.3a1 1 0 0 1 1.4-1.4l5 5a1 1 0 0 1 0 1.4l-5 5a1 1 0 0 1-1.4 0Z" />
              </svg>
            </button>
          </div>

          <div class="flex flex-1 gap-1">
            {STEPS.map((step, index) => (
              <button
                key={step.title}
                type="button"
                onClick={() => goTo(index)}
                aria-label={`Go to step ${index + 1}: ${step.title}`}
                aria-current={index === cursor ? 'step' : undefined}
                class="group flex-1 py-2"
              >
                <span
                  class={`block h-1.5 rounded-full transition-all ${
                    index <= cursor
                      ? SEGMENT_COLOR[step.pipeline]
                      : 'bg-gray-200 group-hover:bg-gray-300 dark:bg-gray-700 dark:group-hover:bg-gray-600'
                  } ${index === cursor ? 'ring-2 ring-gray-400 ring-offset-1 dark:ring-offset-gray-800' : ''}`}
                />
              </button>
            ))}
          </div>

          <span class="text-xs tabular-nums text-gray-500 dark:text-gray-400">
            {cursor + 1}/{STEPS.length}
          </span>
        </div>
      </div>
    </section>
  )
}
