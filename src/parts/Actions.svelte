<script lang="ts">
  import { session } from '../lib/session.svelte.ts'

  let row = $state<HTMLElement>()
  $effect(() => {
    const [first, on] = [0, session.chip].map((i) => row?.children[i] as HTMLElement | undefined)
    // scrollIntoView would also scroll a page the launcher is framed in.
    if (first && on) row!.scrollTo(on.offsetLeft - first.offsetLeft, on.offsetTop - first.offsetTop)
  })
</script>

{#if session.current}
  <div class="actions" bind:this={row}>
    {#each session.actions as a, i (a.label)}
      {const on = $derived(i === session.chip)}
      <button tabindex="-1" class={{ on, armed: on && session.armed }} onclick={() => session.run(session.current!, a)}
        >{(on && session.armed && a.confirm) || a.label}{#if on || a.key}<kbd>{on ? 'Enter' : a.key}</kbd>{/if}</button
      >
    {/each}
  </div>
{/if}
