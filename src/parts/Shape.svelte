<script lang="ts">
  import { session } from '../lib/session.svelte.ts'
  import { cfg } from '../lib/settings.svelte.ts'
  import { outline } from '../ui/shapes.ts'
  import Glyph from '../ui/Glyph.svelte'
</script>

<span class="shape">
  <i class="outline" style:clip-path={outline(cfg.now.shapes[session.source.id] ?? 'cookie7')}></i>
  {#key session.source.id}<span class="swap"><Glyph name={session.source.symbol} size={22} /></span>{/key}
</span>
