<script lang="ts">
  import { session } from '../lib/session.svelte.ts'
</script>

{#if session.grid && session.current}<span class="name clip-text">{session.current.title}{#if session.current.subtitle}<small>{session.current.subtitle}</small>{/if}</span>{/if}
