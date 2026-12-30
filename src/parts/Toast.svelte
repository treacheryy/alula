<script lang="ts">
  import { host } from '../lib/host.svelte.ts'
  import Text from '../ui/Text.svelte'
</script>

{#if host.toast}<div class="toast clip-text" role="status"><Text text={host.toast} /></div>{/if}
