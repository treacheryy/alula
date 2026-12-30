<script lang="ts">
  import { split } from '../lib/emoji.ts'
  import Art from './Art.svelte'

  /** Emoji as Twemoji, matched letters in <b>. */
  let { text, hits = [] }: { text: string; hits?: number[] } = $props()

  const marked = $derived.by(() => {
    if (!hits.length) return null
    const set = new Set(hits)
    const runs: { on: boolean; text: string }[] = []
    for (let i = 0; i < text.length; i++) {
      const on = set.has(i)
      if (runs.at(-1)?.on === on) runs.at(-1)!.text += text[i]
      else runs.push({ on, text: text[i] })
    }
    return runs
  })
</script>

{#snippet plain(t: string)}{#each split(t) as part}{#if part.emoji}<Art char={part.text} />{:else}{part.text}{/if}{/each}{/snippet}

{#if marked}{#each marked as run}{#if run.on}<b>{run.text}</b>{:else}{@render plain(run.text)}{/if}{/each}{:else}{@render plain(text)}{/if}
