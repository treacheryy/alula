<script lang="ts">
  import { session } from '../lib/session.svelte.ts'

  const current = $derived(session.level?.page ? undefined : session.current)
</script>

{#if current?.preview}
  {#key current}<div class="preview" {@attach (el: HTMLElement) => current.preview!(el)}></div>{/key}
{/if}

<style>
  /* Height comes from the results next to it. */
  .preview {
    display: flex;
    flex-direction: column;
    contain: size;
    overflow: hidden;
  }
</style>
