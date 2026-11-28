<template>
  <div class="settings">
    <div class="card">
      <h3 class="title">Profile</h3>
      <p class="muted">Your public details</p>
      <button class="btn-secondary">Edit</button>
    </div>
    <div class="card">
      <h3 class="title">Billing</h3>
      <p class="muted">Plan and invoices</p>
      <button class="btn-secondary">Manage</button>
    </div>
  </div>
</template>
<script setup>
const el = document.querySelector('.x');
el.style.color = '#3b82f6';
</script>
<style scoped>
.settings { display: grid; gap: 16px; padding: 24px; }
.settings .card { padding: 20px; background: #fff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); border: 1px solid #e5e5e5; }
</style>
