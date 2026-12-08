<script lang="ts">
  import type { AppController, Dialog } from '../../app/controller.svelte';
  import Modal from '../components/Modal.svelte';

  let {
    controller: c,
    kind,
    title,
    body,
    confirmLabel,
    cancelLabel,
    onconfirm,
  }: {
    controller: AppController;
    kind: Exclude<Dialog, null>;
    title: string;
    body: string;
    confirmLabel: string;
    cancelLabel?: string;
    onconfirm: () => void;
  } = $props();

  const id = $derived(`${kind}-title`);
</script>

<Modal open={c.dialog === kind} labelledby={id} facingTop={c.dialogFlipped} onclose={() => (c.dialog = null)}>
  <div class="sheet">
    <h1 {id}>{title}</h1>
    <p class="lead">{body}</p>
    <div class="actions">
      <button class="btn danger center" onclick={onconfirm}>{confirmLabel}</button>
      <!-- svelte-ignore a11y_autofocus -->
      <button class="btn primary center" autofocus onclick={() => (c.dialog = null)}>
        {cancelLabel ?? c.t('confirm.cancel')}
      </button>
    </div>
  </div>
</Modal>
