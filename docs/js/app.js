import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

import {
  FIRESTORE_DATABASE_ID,
  LATEST_APK_URL,
  MASTER_ADMIN_EMAILS,
  clearFirebaseConfigOverride,
  getFirebaseConfig,
  saveFirebaseConfigOverride
} from '../firebase-config.js';
import { openCustomerModal, openOrderModal } from './order-modal.js';
import { printWorkOrderDocument } from './pdf-print.js';
import {
  DEFAULT_PDF_SECTION4,
  applyAutoCapitalize,
  escapeHtml,
  exportOrdersToCsv,
  generateInviteCodeString
} from './utils.js';
import {
  renderCentralsView,
  renderCustomersView,
  renderOrdersView,
  renderPdfSection4View,
  renderTeamView
} from './views.js';

const firebaseConfig = getFirebaseConfig();
const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp, FIRESTORE_DATABASE_ID);
const defaultDb = getFirestore(firebaseApp);

const state = {
  user: null,
  role: null, // 'ADMIN' | 'SECRETARY'
  activeTab: 'orders',
  orders: [],
  customers: [],
  pdfSection4: { ...DEFAULT_PDF_SECTION4 },
  teamMembers: [],
  inviteCodes: [],
  installations: [],
  alterationLogs: [],
  searchQuery: '',
  statusFilter: 'ALL',
  customerSearch: ''
};

let unsubscribers = [];
let deferredInstallPrompt = null;

// DOM refs
const authScreen = document.getElementById('auth-screen');
const appShell = document.getElementById('app-shell');
const authErrorEl = document.getElementById('auth-error');
const viewContainer = document.getElementById('view-container');
const pageTitleEl = document.getElementById('page-title');
const pageSubtitleEl = document.getElementById('page-subtitle');
const topbarActionsEl = document.getElementById('topbar-actions');
const sidebarRoleEl = document.getElementById('sidebar-role');
const userEmailEl = document.getElementById('user-email');
const badgeOrdersEl = document.getElementById('badge-orders');
const badgeCustomersEl = document.getElementById('badge-customers');
const syncPillEl = document.getElementById('sync-pill');
const syncLabelEl = document.getElementById('sync-label');
const linkApkEl = document.getElementById('link-download-apk');
const btnInstallPwa = document.getElementById('btn-install-pwa');
const btnInstallPwaAuth = document.getElementById('btn-install-pwa-auth');

if (linkApkEl) linkApkEl.href = LATEST_APK_URL;

// Register Service Worker for Desktop PWA installation with automatic update check
if ('serviceWorker' in navigator) {
  let swReloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swReloaded) return;
    swReloaded = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  btnInstallPwa?.classList.remove('hidden');
  btnInstallPwaAuth?.classList.remove('hidden');
});

async function triggerPwaInstall() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  btnInstallPwa?.classList.add('hidden');
  btnInstallPwaAuth?.classList.add('hidden');
}

btnInstallPwa?.addEventListener('click', triggerPwaInstall);
btnInstallPwaAuth?.addEventListener('click', triggerPwaInstall);

function updateOnlineBadge() {
  const online = navigator.onLine;
  syncPillEl?.classList.toggle('online', online);
  syncPillEl?.classList.toggle('offline', !online);
  if (syncLabelEl) {
    syncLabelEl.textContent = online ? 'Online • Sincronizado' : 'Offline • Sem conexão';
  }
}

window.addEventListener('online', updateOnlineBadge);
window.addEventListener('offline', updateOnlineBadge);

// Global auto-capitalization across all Desktop text inputs (runs in capture phase before handlers)
document.addEventListener(
  'input',
  (e) => {
    if (e.isComposing) return;
    applyAutoCapitalize(e.target);
  },
  true
);
updateOnlineBadge();

function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function showAuthError(msg) {
  if (!authErrorEl) return;
  if (!msg) {
    authErrorEl.classList.add('hidden');
    authErrorEl.textContent = '';
    return;
  }
  authErrorEl.textContent = msg;
  authErrorEl.classList.remove('hidden');
}

function clearListeners() {
  unsubscribers.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
  unsubscribers = [];
}

async function resolveOfficeRole(firebaseUser) {
  const email = (firebaseUser.email || '').trim().toLowerCase();
  if (MASTER_ADMIN_EMAILS.includes(email)) {
    return 'ADMIN';
  }
  try {
    const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
    if (userDoc.exists()) {
      const data = userDoc.data();
      if (data.isActive !== false && (data.role === 'ADMIN' || data.role === 'SECRETARY')) {
        return data.role;
      }
    }
  } catch {}
  try {
    if (email) {
      const techDoc = await getDoc(doc(db, 'authorized_technicians', email));
      if (techDoc.exists()) {
        const data = techDoc.data();
        if (data.isActive !== false && (data.role === 'ADMIN' || data.role === 'SECRETARY')) {
          return data.role;
        }
      }
    }
  } catch {}
  return null;
}

function startRealtimeListeners() {
  clearListeners();

  // 1. Work Orders (named DB — identical to Android WorkOrderRepository)
  unsubscribers.push(
    onSnapshot(
      collection(db, 'work_orders'),
      (snap) => {
        const parsed = [];
        snap.forEach((d) => {
          const raw = d.data();
          try {
            if (raw.jsonData) {
              parsed.push({ ...JSON.parse(raw.jsonData), isSynced: true });
            } else if (raw.id) {
              parsed.push(raw);
            }
          } catch {}
        });
        parsed.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
        state.orders = parsed;
        if (badgeOrdersEl) badgeOrdersEl.textContent = String(parsed.length);
        if (state.activeTab === 'orders') renderActiveTab();
      },
      (err) => showToast(`Aviso O.S.: ${err.message}`)
    )
  );

  // 2. Customers (named DB)
  unsubscribers.push(
    onSnapshot(collection(db, 'customers'), (snap) => {
      const list = [];
      snap.forEach((d) => {
        const raw = d.data();
        try {
          if (raw.jsonData) {
            list.push(JSON.parse(raw.jsonData));
          } else if (raw.name) {
            list.push({ id: d.id, ...raw });
          }
        } catch {}
      });
      list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
      state.customers = list;
      if (badgeCustomersEl) badgeCustomersEl.textContent = String(list.length);
      if (state.activeTab === 'customers') renderActiveTab();
    })
  );

  // 3. PDF Section 4 Config (named DB)
  unsubscribers.push(
    onSnapshot(doc(db, 'company_settings', 'pdf_section4'), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        state.pdfSection4 = {
          osTitle: d.osTitle || DEFAULT_PDF_SECTION4.osTitle,
          osText: d.osText || DEFAULT_PDF_SECTION4.osText,
          estimateTitle: d.estimateTitle || DEFAULT_PDF_SECTION4.estimateTitle,
          estimateText: d.estimateText || DEFAULT_PDF_SECTION4.estimateText,
          newEquipmentTitle: d.newEquipmentTitle || DEFAULT_PDF_SECTION4.newEquipmentTitle,
          newEquipmentText: d.newEquipmentText || DEFAULT_PDF_SECTION4.newEquipmentText
        };
        if (state.activeTab === 'pdf4') renderActiveTab();
      }
    })
  );

  // 4. Authorized Team Members (named DB)
  unsubscribers.push(
    onSnapshot(collection(db, 'authorized_technicians'), (snap) => {
      const list = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => String(a.name || a.email || '').localeCompare(String(b.name || b.email || '')));
      state.teamMembers = list;
      if (state.activeTab === 'team') renderActiveTab();
    })
  );

  // 5. Invite Codes (named DB, Full Admin only)
  if (state.role === 'ADMIN') {
    unsubscribers.push(
      onSnapshot(collection(db, 'invite_codes'), (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
        state.inviteCodes = list;
        if (state.activeTab === 'team') renderActiveTab();
      })
    );
  }

  // 6. Central Installations & Logs (try named DB and merge default DB fallback)
  const mergeByIdDesc = (a, b) => {
    const map = new Map();
    [...a, ...b].forEach((item) => map.set(item.id, item));
    return Array.from(map.values()).sort((x, y) => (Number(y.timestamp) || 0) - (Number(x.timestamp) || 0));
  };

  let namedInstallations = [];
  let defaultInstallations = [];
  unsubscribers.push(
    onSnapshot(
      collection(db, 'installations'),
      (snap) => {
        namedInstallations = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        state.installations = mergeByIdDesc(namedInstallations, defaultInstallations);
        if (state.activeTab === 'centrals') renderActiveTab();
      },
      () => {}
    )
  );
  unsubscribers.push(
    onSnapshot(
      collection(defaultDb, 'installations'),
      (snap) => {
        defaultInstallations = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        state.installations = mergeByIdDesc(namedInstallations, defaultInstallations);
        if (state.activeTab === 'centrals') renderActiveTab();
      },
      () => {}
    )
  );

  let namedLogs = [];
  let defaultLogs = [];
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'central_alteration_logs'), orderBy('timestamp', 'desc'), limit(100)),
      (snap) => {
        namedLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        state.alterationLogs = mergeByIdDesc(namedLogs, defaultLogs);
        if (state.activeTab === 'centrals') renderActiveTab();
      },
      () => {}
    )
  );
  unsubscribers.push(
    onSnapshot(
      query(collection(defaultDb, 'central_alteration_logs'), orderBy('timestamp', 'desc'), limit(100)),
      (snap) => {
        defaultLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        state.alterationLogs = mergeByIdDesc(namedLogs, defaultLogs);
        if (state.activeTab === 'centrals') renderActiveTab();
      },
      () => {}
    )
  );
}

// FIRESTORE WRITE ACTIONS
async function saveWorkOrderToCloud(order, previousId) {
  if (previousId && previousId !== order.id) {
    await deleteDoc(doc(db, 'work_orders', previousId));
  }
  const cleanOrder = { ...order, isSynced: true };
  await setDoc(doc(db, 'work_orders', cleanOrder.id), {
    id: cleanOrder.id,
    clientName: cleanOrder.clientName,
    status: cleanOrder.status,
    jsonData: JSON.stringify(cleanOrder),
    updatedAt: Date.now()
  });

  // Update customer memory just like Android
  const nameTrim = (cleanOrder.clientName || '').trim();
  if (nameTrim) {
    const existing = state.customers.find(
      (c) =>
        (cleanOrder.clientDocument && c.document?.toLowerCase() === cleanOrder.clientDocument.toLowerCase()) ||
        (cleanOrder.clientPhone && c.phone === cleanOrder.clientPhone) ||
        c.name?.toLowerCase() === nameTrim.toLowerCase()
    );
    const customerProfile = {
      id: existing ? existing.id : (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
      name: nameTrim,
      document: cleanOrder.clientDocument || existing?.document || '',
      phone: cleanOrder.clientPhone || existing?.phone || '',
      address: cleanOrder.clientAddress || existing?.address || '',
      city: cleanOrder.clientCity || existing?.city || '',
      state: cleanOrder.clientState || existing?.state || '',
      registeredDoors: cleanOrder.doors || existing?.registeredDoors || [],
      lastServiceDate: cleanOrder.serviceDate || existing?.lastServiceDate || ''
    };
    await saveCustomerToCloud(customerProfile, true);
  }
  showToast(`O.S. ${cleanOrder.id} salva e sincronizada!`);
}

async function saveCustomerToCloud(customer, silent = false) {
  await setDoc(doc(db, 'customers', customer.id), {
    id: customer.id,
    name: customer.name,
    jsonData: JSON.stringify(customer),
    updatedAt: Date.now()
  });
  if (!silent) showToast('Cliente salvo e sincronizado!');
}

async function savePdfSection4ToCloud(cfg) {
  await setDoc(
    doc(db, 'company_settings', 'pdf_section4'),
    {
      osTitle: cfg.osTitle,
      osText: cfg.osText,
      estimateTitle: cfg.estimateTitle,
      estimateText: cfg.estimateText,
      newEquipmentTitle: cfg.newEquipmentTitle,
      newEquipmentText: cfg.newEquipmentText,
      updatedAt: Date.now()
    },
    { merge: true }
  );
  showToast('Campo 4 do PDF salvo e sincronizado!');
}

// NAVIGATION & RENDERING
const TAB_HEADERS = {
  orders: [
    'Ordens de Serviço e Orçamentos',
    'Sincronização em tempo real com a equipe em campo'
  ],
  customers: [
    'Clientes e Portas Cadastradas',
    'Base compartilhada entre o escritório e os técnicos'
  ],
  pdf4: [
    'Configurar Campo 4 do PDF',
    'Textos padrão exibidos no rodapé dos PDFs de O.S. e Orçamento'
  ],
  team: [
    'Equipe e Códigos de Convite',
    'Controle de acesso para Administração e Técnicos'
  ],
  centrals: [
    'Centrais Eletrônicas (Backups e Auditoria)',
    'Consulta de backups e histórico salvo em campo'
  ]
};

function renderTopbarActions() {
  if (!topbarActionsEl) return;
  if (state.activeTab === 'orders') {
    topbarActionsEl.innerHTML = `
      <button type="button" id="btn-export-csv" class="btn btn-blue">⬇ Exportar CSV</button>
      <button type="button" id="btn-new-order" class="btn btn-amber">+ Nova O.S. / Orçamento</button>
    `;
    topbarActionsEl.querySelector('#btn-export-csv')?.addEventListener('click', () => {
      exportOrdersToCsv(state.orders);
      showToast('Planilha CSV exportada!');
    });
    topbarActionsEl.querySelector('#btn-new-order')?.addEventListener('click', () => {
      openOrderModal({
        existingOrder: null,
        allOrders: state.orders,
        customers: state.customers,
        technicianDefault: state.user?.displayName || state.user?.email || 'Click Door',
        onSave: saveWorkOrderToCloud
      });
    });
  } else if (state.activeTab === 'customers') {
    topbarActionsEl.innerHTML = `
      <button type="button" id="btn-new-customer" class="btn btn-amber">+ Novo Cliente</button>
    `;
    topbarActionsEl.querySelector('#btn-new-customer')?.addEventListener('click', () => {
      openCustomerModal({
        existingCustomer: null,
        onSave: (c) => saveCustomerToCloud(c)
      });
    });
  } else {
    topbarActionsEl.innerHTML = '';
  }
}

function renderActiveTab() {
  const [title, subtitle] = TAB_HEADERS[state.activeTab] || TAB_HEADERS.orders;
  if (pageTitleEl) pageTitleEl.textContent = title;
  if (pageSubtitleEl) pageSubtitleEl.textContent = subtitle;
  renderTopbarActions();

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
  });

  if (state.activeTab === 'orders') {
    renderOrdersView(viewContainer, state, {
      onSearchOrders: (val) => {
        state.searchQuery = val;
        renderActiveTab();
        const input = document.getElementById('orders-search');
        if (input) {
          input.focus();
          input.setSelectionRange(val.length, val.length);
        }
      },
      onFilterStatus: (val) => {
        state.statusFilter = val;
        renderActiveTab();
      },
      onPrintOrder: (orderId, includePrices) => {
        const order = state.orders.find((o) => o.id === orderId);
        if (order) printWorkOrderDocument(order, state.pdfSection4, { includePrices });
      },
      onEditOrder: (orderId) => {
        const order = state.orders.find((o) => o.id === orderId);
        if (!order) return;
        openOrderModal({
          existingOrder: order,
          allOrders: state.orders,
          customers: state.customers,
          onSave: saveWorkOrderToCloud,
          onPrint: (draftOrder) =>
            printWorkOrderDocument(draftOrder, state.pdfSection4, { includePrices: true }),
          onDelete: async (idToDelete) => {
            if (!confirm(`Excluir permanentemente o registro ${idToDelete}?`)) return false;
            await deleteDoc(doc(db, 'work_orders', idToDelete));
            showToast(`Registro ${idToDelete} excluído.`);
            return true;
          }
        });
      }
    });
  } else if (state.activeTab === 'customers') {
    renderCustomersView(viewContainer, state, {
      onSearchCustomers: (val) => {
        state.customerSearch = val;
        renderActiveTab();
        const input = document.getElementById('customers-search');
        if (input) {
          input.focus();
          input.setSelectionRange(val.length, val.length);
        }
      },
      onEditCustomer: (id) => {
        const c = state.customers.find((x) => x.id === id);
        if (!c) return;
        openCustomerModal({
          existingCustomer: c,
          onSave: (updated) => saveCustomerToCloud(updated),
          onDelete: async (idToDelete) => {
            if (!confirm('Excluir este cliente do cadastro?')) return false;
            await deleteDoc(doc(db, 'customers', idToDelete));
            showToast('Cliente excluído.');
            return true;
          }
        });
      }
    });
  } else if (state.activeTab === 'pdf4') {
    renderPdfSection4View(viewContainer, state, {
      onSavePdfSection4: savePdfSection4ToCloud
    });
  } else if (state.activeTab === 'team') {
    renderTeamView(
      viewContainer,
      { ...state, isFullAdmin: state.role === 'ADMIN' },
      {
        onGenerateInvite: async (role) => {
          const code = generateInviteCodeString(role);
          const now = Date.now();
          await setDoc(doc(db, 'invite_codes', code), {
            code,
            role,
            createdBy: (state.user?.email || '').toLowerCase(),
            createdAt: now,
            expiresAt: now + 3600000,
            used: false
          });
          showToast(`Código ${code} gerado (válido por 1 hora)!`);
        },
        onCopyInvite: async (code) => {
          await navigator.clipboard.writeText(code);
          showToast(`Código ${code} copiado!`);
        },
        onDeleteInvite: async (code) => {
          await deleteDoc(doc(db, 'invite_codes', code));
          showToast(`Código ${code} removido.`);
        },
        onAddMember: async ({ name, email, role }) => {
          await setDoc(doc(db, 'authorized_technicians', email), {
            email,
            name,
            role,
            isActive: true,
            invitedBy: (state.user?.email || '').toLowerCase(),
            createdAt: Date.now()
          });
          showToast(`${name} autorizado com sucesso!`);
        },
        onToggleMember: async (email, currentActive) => {
          await updateDoc(doc(db, 'authorized_technicians', email.toLowerCase()), {
            isActive: !currentActive
          });
          showToast(currentActive ? 'Acesso bloqueado.' : 'Acesso reativado.');
        },
        onDeleteMember: async (email) => {
          if (!confirm(`Remover ${email} da equipe autorizada?`)) return;
          await deleteDoc(doc(db, 'authorized_technicians', email.toLowerCase()));
          showToast('Membro removido.');
        }
      }
    );
  } else if (state.activeTab === 'centrals') {
    renderCentralsView(viewContainer, state);
  }
}

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeTab = btn.dataset.tab;
    renderActiveTab();
  });
});

// AUTH HANDLERS
document.getElementById('btn-google-login')?.addEventListener('click', async () => {
  showAuthError('');
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (err.code === 'auth/unauthorized-domain') {
      showAuthError(
        `Domínio "${window.location.hostname}" ainda não autorizado no Firebase Auth. Adicione este domínio em Firebase Console > Authentication > Settings > Authorized domains.`
      );
    } else {
      showAuthError(`Erro no login Google: ${err.message}`);
    }
  }
});

document.getElementById('email-login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  showAuthError('');
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    showAuthError(`E-mail ou senha inválidos (${err.code || err.message}).`);
  }
});

document.getElementById('btn-logout')?.addEventListener('click', async () => {
  clearListeners();
  await signOut(auth);
});

// FIREBASE CONFIG MODAL
document.getElementById('btn-config-firebase')?.addEventListener('click', () => {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;
  const cur = getFirebaseConfig();
  modalRoot.innerHTML = `
    <div class="modal-box modal-sm">
      <div class="modal-header">
        <h3>Configuração Firebase Web</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-close-fb">✕</button>
      </div>
      <form id="fb-cfg-form" class="modal-body">
        <div style="font-size:12.5px;color:#475569;">
          Já vem pré-configurado para o projeto <strong>${escapeHtml(cur.projectId)}</strong>. Altere apenas se registrar um novo App Web no Console do Firebase.
        </div>
        <label class="field"><span>apiKey</span><input name="apiKey" value="${escapeHtml(cur.apiKey)}" required /></label>
        <label class="field"><span>authDomain</span><input name="authDomain" value="${escapeHtml(cur.authDomain)}" required /></label>
        <label class="field"><span>projectId</span><input name="projectId" value="${escapeHtml(cur.projectId)}" required /></label>
        <label class="field"><span>appId</span><input name="appId" value="${escapeHtml(cur.appId)}" /></label>
      </form>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" id="btn-reset-fb">Restaurar Padrão</button>
        <button type="submit" form="fb-cfg-form" class="btn btn-primary">Salvar e Recarregar</button>
      </div>
    </div>
  `;
  modalRoot.classList.remove('hidden');
  const close = () => {
    modalRoot.classList.add('hidden');
    modalRoot.innerHTML = '';
  };
  modalRoot.querySelector('#btn-close-fb')?.addEventListener('click', close);
  modalRoot.querySelector('#btn-reset-fb')?.addEventListener('click', () => {
    clearFirebaseConfigOverride();
    window.location.reload();
  });
  modalRoot.querySelector('#fb-cfg-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    saveFirebaseConfigOverride({
      apiKey: String(fd.get('apiKey') || '').trim(),
      authDomain: String(fd.get('authDomain') || '').trim(),
      projectId: String(fd.get('projectId') || '').trim(),
      appId: String(fd.get('appId') || '').trim()
    });
    window.location.reload();
  });
});

onAuthStateChanged(auth, async (firebaseUser) => {
  if (!firebaseUser) {
    clearListeners();
    state.user = null;
    state.role = null;
    appShell?.classList.add('hidden');
    authScreen?.classList.remove('hidden');
    return;
  }

  const role = await resolveOfficeRole(firebaseUser);
  if (!role) {
    await signOut(auth);
    showAuthError(
      'Esta conta não tem permissão de Administrador ou Administração. O painel desktop é exclusivo para o escritório.'
    );
    return;
  }

  state.user = firebaseUser;
  state.role = role;
  if (sidebarRoleEl) {
    sidebarRoleEl.textContent = role === 'ADMIN' ? 'Administrador' : 'Administração';
  }
  if (userEmailEl) {
    userEmailEl.textContent = firebaseUser.email || '—';
  }

  showAuthError('');
  authScreen?.classList.add('hidden');
  appShell?.classList.remove('hidden');
  startRealtimeListeners();
  renderActiveTab();
});
