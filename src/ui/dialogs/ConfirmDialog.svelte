<script lang="ts">
  import type { AppController, Dialog } from '../../app/controller.svelte';
  import Modal from '../components/Modal.svelte';

  let {
    controller: c,
    kind,
    title,
    body,
    confirmLabel,
    onconfirm,
  }: {
    controller: AppController;
    kind: Exclude<Dialog, null>;
    title: string;
    body: string;
    confirmLabel: string;
    onconfirm: () => void;
  } = $props();

  const id = $derived(`${kind}-title`);
</script>

<Modal open={c.dialog === kind} labelledby={id} onclose={() => (c.dialog = null)}>
  <div class="panel">
    <div class="greca"></div>
    <h1 {id}>{title}</h1>
    <p>{body}</p>
    <div class="actions">
      <button class="block danger wide" onclick={onconfirm}>{confirmLabel}</button>
      <!-- svelte-ignore a11y_autofocus -->
      <button class="block wide" autofocus onclick={() => (c.dialog = null)}>{c.t('confirm.cancel')}</button>
    </div>
  </div>
</Modal>
