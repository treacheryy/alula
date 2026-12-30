<script lang="ts">
  import { host } from '../lib/host.svelte.ts'
  import { session } from '../lib/session.svelte.ts'
  import { cfg } from '../lib/settings.svelte.ts'
</script>

<input
  class="input"
  bind:value={host.query}
  placeholder={host.ask?.label ?? session.level?.title ?? cfg.now.look.placeholder}
  aria-label={host.ask?.label ?? session.source.name}
  role="combobox"
  aria-expanded="true"
  aria-controls="results"
  aria-activedescendant="selected"
  spellcheck="false"
  autocomplete="off"
/>

<style>
  .input {
    min-width: 0;
    height: 100%;
    padding: 0;
    border: 0;
    outline: 0;
    background: none;
    caret-color: var(--accent);
  }
  .input::placeholder {
    color: var(--dim);
  }
</style>
