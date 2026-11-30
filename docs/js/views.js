import {
  DEFAULT_PDF_SECTION4,
  STATUS_META,
  computeOrderTotals,
  escapeHtml,
  formatBRL,
  formatTimestamp,
  getFullAddress,
  isNewEquipmentEstimate
} from './utils.js';

export function renderOrdersView(container, state, actions) {
  const { orders, searchQuery, statusFilter } = state;
  const q = (searchQuery || '').trim().toLowerCase();

  const filtered = orders.filter((o) => {
    const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
    if (!matchesStatus) return false;
    if (!q) return true;
    return (
      String(o.id || '').toLowerCase().includes(q) ||
      String(o.clientName || '').toLowerCase().includes(q) ||
      String(o.clientDocument || '').toLowerCase().includes(q) ||
      String(o.technicianName || '').toLowerCase().includes(q)
    );
  });

  const countCompleted = orders.filter((o) => o.status === 'COMPLETED').length;
  const countInProgress = orders.filter((o) => o.status === 'IN_PROGRESS' || o.status === 'PENDING').length;
  const countEstimates = orders.filter((o) => o.status === 'ESTIMATE').length;
  const completedRevenue = orders
    .filter((o) => o.status === 'COMPLETED')
    .reduce((sum, o) => sum + computeOrderTotals(o).effectiveTotal, 0);

  const filterChips = [
    ['ALL', `Todas (${orders.length})`],
    ['ESTIMATE', `Orçamentos (${countEstimates})`],
    ['IN_PROGRESS', 'Em Andamento'],
    ['PENDING', 'Pendentes'],
    ['COMPLETED', `Concluídas (${countCompleted})`],
    ['CANCELLED', 'Canceladas']
  ]
    .map(
      ([val, label]) =>
        `<button type="button" class="chip ${statusFilter === val ? 'active' : ''}" data-status-filter="${val}">${escapeHtml(label)}</button>`
    )
    .join('');

  const rowsHtml = filtered
    .map((order) => {
      const isNewEquip = isNewEquipmentEstimate(order);
      const isMaintEst = order.status === 'ESTIMATE' && !isNewEquip;
      const meta = isNewEquip
        ? { label: 'Orç. Equip. Novo', pillClass: 'pill-new-equip' }
        : isMaintEst
          ? { label: 'Orç. Manutenção', pillClass: 'pill-estimate' }
          : STATUS_META[order.status] || { label: order.status, pillClass: 'pill-neutral' };
      const totals = computeOrderTotals(order);
      const doorsCount = (order.doors || []).length;
      const isSigned = Boolean(order.customerSignatureBase64);

      return `
        <tr class="clickable-row" data-open-order="${escapeHtml(order.id)}" tabindex="0" role="button" aria-label="Abrir ${escapeHtml(order.id)} - ${escapeHtml(order.clientName || 'Sem nome')}">
          <td>
            <div class="cell-main mono">${escapeHtml(order.id)}</div>
            <div class="cell-sub">${escapeHtml(order.serviceDate || '—')}</div>
          </td>
          <td>
            <div class="cell-main">${escapeHtml(order.clientName || 'Sem nome')}</div>
            <div class="cell-sub">${escapeHtml(order.clientPhone || order.clientDocument || '—')}</div>
          </td>
          <td>
            <div>${escapeHtml(order.technicianName || '—')}</div>
            <div class="cell-sub">${doorsCount} ${doorsCount === 1 ? 'equipamento' : 'equipamentos'}</div>
          </td>
          <td>
            <span class="pill ${meta.pillClass}">${escapeHtml(meta.label)}</span>
            <div class="cell-sub">${isSigned ? '✓ Assinada' : 'Sem assinatura'}</div>
          </td>
          <td>
            <div class="row-end-cell">
              <div>
                <div class="cell-main">${formatBRL(totals.effectiveTotal)}</div>
                ${totals.hasDiscount ? `<div class="cell-sub">Desc. de ${formatBRL(totals.rawTotal)}</div>` : ''}
              </div>
              <span class="row-chevron" aria-hidden="true">›</span>
            </div>
          </td>
        </tr>`;
    })
    .join('');

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total de Registros</div>
        <div class="kpi-value">${orders.length}</div>
        <div class="kpi-sub">O.S. e Orçamentos na nuvem</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Em Campo / Pendentes</div>
        <div class="kpi-value">${countInProgress}</div>
        <div class="kpi-sub">Aguardando conclusão</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Orçamentos Ativos</div>
        <div class="kpi-value">${countEstimates}</div>
        <div class="kpi-sub">Propostas comerciais</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Faturamento Concluído</div>
        <div class="kpi-value">${formatBRL(completedRevenue)}</div>
        <div class="kpi-sub">${countCompleted} O.S. concluídas</div>
      </div>
    </div>

    <div class="card">
      <div class="toolbar">
        <input id="orders-search" class="search-input" type="search" placeholder="Buscar por nº da O.S., cliente, CNPJ/CPF ou técnico..." value="${escapeHtml(searchQuery)}" />
        <div class="filter-group">${filterChips}</div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="empty-state">
               <h4>Nenhuma O.S. encontrada</h4>
               <p>Ajuste os filtros ou clique em "+ Nova O.S. / Orçamento" no topo.</p>
             </div>`
          : `<div class="table-wrap">
               <table>
                 <thead>
                   <tr>
                     <th>Número / Data</th>
                     <th>Cliente</th>
                     <th>Técnico / Equip.</th>
                     <th>Status</th>
                     <th>Valor</th>
                   </tr>
                 </thead>
                 <tbody>${rowsHtml}</tbody>
               </table>
             </div>`
      }
    </div>
  `;

  const searchInput = container.querySelector('#orders-search');
  searchInput?.addEventListener('input', (e) => actions.onSearchOrders(e.target.value));
  container.querySelectorAll('[data-status-filter]').forEach((btn) =>
    btn.addEventListener('click', () => actions.onFilterStatus(btn.dataset.statusFilter))
  );
  container.querySelectorAll('[data-open-order]').forEach((row) => {
    const open = () => actions.onEditOrder(row.dataset.openOrder);
    row.addEventListener('click', open);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  });
}

export function renderCustomersView(container, state, actions) {
  const { customers, customerSearch } = state;
  const q = (customerSearch || '').trim().toLowerCase();
  const filtered = customers.filter((c) => {
    if (!q) return true;
    return (
      String(c.name || '').toLowerCase().includes(q) ||
      String(c.document || '').toLowerCase().includes(q) ||
      String(c.phone || '').toLowerCase().includes(q) ||
      String(c.address || '').toLowerCase().includes(q)
    );
  });

  const rowsHtml = filtered
    .map((c) => {
      const doors = c.registeredDoors || [];
      return `
        <tr class="clickable-row" data-open-customer="${escapeHtml(c.id)}" tabindex="0" role="button" aria-label="Abrir cliente ${escapeHtml(c.name)}">
          <td>
            <div class="cell-main">${escapeHtml(c.name)}</div>
            <div class="cell-sub">${escapeHtml(c.document || 'Sem documento')}</div>
          </td>
          <td>${escapeHtml(c.phone || '—')}</td>
          <td>${escapeHtml(getFullAddress(c) || '—')}</td>
          <td><span class="pill pill-neutral">${doors.length} ${doors.length === 1 ? 'equipamento' : 'equipamentos'}</span></td>
          <td>
            <div class="row-end-cell">
              <span>${escapeHtml(c.lastServiceDate || '—')}</span>
              <span class="row-chevron" aria-hidden="true">›</span>
            </div>
          </td>
        </tr>`;
    })
    .join('');

  container.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <input id="customers-search" class="search-input" type="search" placeholder="Buscar cliente por nome, CNPJ/CPF, telefone ou endereço..." value="${escapeHtml(customerSearch)}" />
        <div style="font-size:12.5px;color:#64748B;font-weight:700;">${filtered.length} cliente(s)</div>
      </div>
      ${
        filtered.length === 0
          ? `<div class="empty-state"><h4>Nenhum cliente cadastrado</h4><p>Clientes criados nas O.S. aparecem automaticamente aqui.</p></div>`
          : `<div class="table-wrap">
               <table>
                 <thead>
                   <tr>
                     <th>Cliente</th>
                     <th>Telefone</th>
                     <th>Endereço</th>
                     <th>Equipamentos</th>
                     <th>Último Atendimento</th>
                   </tr>
                 </thead>
                 <tbody>${rowsHtml}</tbody>
               </table>
             </div>`
      }
    </div>
  `;

  container.querySelector('#customers-search')?.addEventListener('input', (e) => actions.onSearchCustomers(e.target.value));
  container.querySelectorAll('[data-open-customer]').forEach((row) => {
    const open = () => actions.onEditCustomer(row.dataset.openCustomer);
    row.addEventListener('click', open);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  });
}

export function renderPdfSection4View(container, state, actions) {
  const cfg = { ...DEFAULT_PDF_SECTION4, ...(state.pdfSection4 || {}) };
  container.innerHTML = `
    <form id="pdf4-form" class="card card-pad" style="display:flex;flex-direction:column;gap:20px;max-width:920px;">
      <div style="font-size:13px;color:#475569;">
        As alterações feitas aqui são sincronizadas em tempo real com todos os celulares da equipe e aplicadas imediatamente nos PDFs gerados no celular e no escritório.
      </div>

      <div class="sub-card">
        <div class="sub-card-title">Campo 4 — Ordem de Serviço (O.S.)</div>
        <label class="field">
          <span>Título do Campo 4 (O.S.)</span>
          <input name="osTitle" value="${escapeHtml(cfg.osTitle)}" required />
        </label>
        <label class="field">
          <span>Texto do Campo 4 (O.S.)</span>
          <textarea name="osText" rows="5" required>${escapeHtml(cfg.osText)}</textarea>
        </label>
      </div>

      <div class="sub-card">
        <div class="sub-card-title">Campo 4 — Orçamento de Manutenção</div>
        <label class="field">
          <span>Título do Campo 4 (Orçamento Manutenção)</span>
          <input name="estimateTitle" value="${escapeHtml(cfg.estimateTitle)}" required />
        </label>
        <label class="field">
          <span>Texto do Campo 4 (Orçamento Manutenção)</span>
          <textarea name="estimateText" rows="5" required>${escapeHtml(cfg.estimateText)}</textarea>
        </label>
      </div>

      <div class="sub-card">
        <div class="sub-card-title">Campo 4 — Orçamento de Equipamento Novo</div>
        <label class="field">
          <span>Título do Campo 4 (Equipamento Novo)</span>
          <input name="newEquipmentTitle" value="${escapeHtml(cfg.newEquipmentTitle)}" required />
        </label>
        <label class="field">
          <span>Texto do Campo 4 (Equipamento Novo)</span>
          <textarea name="newEquipmentText" rows="5" required>${escapeHtml(cfg.newEquipmentText)}</textarea>
        </label>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
        <button type="button" id="btn-reset-pdf4" class="btn btn-outline">Restaurar Padrão</button>
        <button type="submit" id="btn-save-pdf4" class="btn btn-amber">Salvar e Sincronizar Campo 4</button>
      </div>
    </form>
  `;

  container.querySelector('#btn-reset-pdf4')?.addEventListener('click', () => {
    const form = container.querySelector('#pdf4-form');
    form.osTitle.value = DEFAULT_PDF_SECTION4.osTitle;
    form.osText.value = DEFAULT_PDF_SECTION4.osText;
    form.estimateTitle.value = DEFAULT_PDF_SECTION4.estimateTitle;
    form.estimateText.value = DEFAULT_PDF_SECTION4.estimateText;
    form.newEquipmentTitle.value = DEFAULT_PDF_SECTION4.newEquipmentTitle;
    form.newEquipmentText.value = DEFAULT_PDF_SECTION4.newEquipmentText;
  });

  container.querySelector('#pdf4-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await actions.onSavePdfSection4({
      osTitle: String(fd.get('osTitle') || '').trim() || DEFAULT_PDF_SECTION4.osTitle,
      osText: String(fd.get('osText') || '').trim() || DEFAULT_PDF_SECTION4.osText,
      estimateTitle: String(fd.get('estimateTitle') || '').trim() || DEFAULT_PDF_SECTION4.estimateTitle,
      estimateText: String(fd.get('estimateText') || '').trim() || DEFAULT_PDF_SECTION4.estimateText,
      newEquipmentTitle:
        String(fd.get('newEquipmentTitle') || '').trim() || DEFAULT_PDF_SECTION4.newEquipmentTitle,
      newEquipmentText:
        String(fd.get('newEquipmentText') || '').trim() || DEFAULT_PDF_SECTION4.newEquipmentText
    });
  });
}

export function renderTeamView(container, state, actions) {
  const { teamMembers, inviteCodes, isFullAdmin } = state;

  const inviteRows = inviteCodes
    .map((inv) => {
      const expired = Date.now() > Number(inv.expiresAt || 0);
      const roleLabel = inv.role === 'SECRETARY' ? 'Administração' : 'Técnico';
      const statusBadge = inv.used
        ? `<span class="pill pill-completed">Usado por ${escapeHtml(inv.usedByEmail || '')}</span>`
        : expired
          ? '<span class="pill pill-cancelled">Expirado</span>'
          : '<span class="pill pill-estimate">Ativo (1h)</span>';

      return `
        <tr>
          <td class="mono" style="font-weight:800;font-size:14px;color:#0F2A4A;">${escapeHtml(inv.code)}</td>
          <td>${escapeHtml(roleLabel)}</td>
          <td>${statusBadge}</td>
          <td>${formatTimestamp(inv.expiresAt)}</td>
          <td>
            <div class="actions-row">
              <button type="button" class="btn btn-outline btn-sm" data-copy-code="${escapeHtml(inv.code)}">Copiar</button>
              ${
                isFullAdmin
                  ? `<button type="button" class="btn btn-danger-light btn-sm" data-delete-code="${escapeHtml(inv.code)}">Remover</button>`
                  : ''
              }
            </div>
          </td>
        </tr>`;
    })
    .join('');

  const teamRows = teamMembers
    .map((m) => {
      const roleLabel = m.role === 'ADMIN' ? 'Administrador' : m.role === 'SECRETARY' ? 'Administração' : 'Técnico';
      return `
        <tr>
          <td>
            <div class="cell-main">${escapeHtml(m.name || 'Sem nome')}</div>
            <div class="cell-sub">${escapeHtml(m.email)}</div>
          </td>
          <td><span class="pill pill-neutral">${escapeHtml(roleLabel)}</span></td>
          <td>
            <span class="pill ${m.isActive ? 'pill-completed' : 'pill-cancelled'}">${m.isActive ? 'Ativo' : 'Bloqueado'}</span>
          </td>
          <td>
            ${
              isFullAdmin
                ? `<div class="actions-row">
                     <button type="button" class="btn btn-outline btn-sm" data-toggle-member="${escapeHtml(m.email)}" data-active="${m.isActive ? '1' : '0'}">${m.isActive ? 'Bloquear' : 'Reativar'}</button>
                     <button type="button" class="btn btn-danger-light btn-sm" data-delete-member="${escapeHtml(m.email)}">Remover</button>
                   </div>`
                : '<span class="cell-sub">Somente Administrador</span>'
            }
          </td>
        </tr>`;
    })
    .join('');

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px;">
      ${
        isFullAdmin
          ? `<div class="card card-pad">
               <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
                 <div>
                   <h3 style="margin:0;font-size:16px;color:#0F2A4A;">Códigos de Convite (uso único • validade 1 hora)</h3>
                   <div style="font-size:12.5px;color:#64748B;">Gere um código rápido para novos membros entrarem no aplicativo Android.</div>
                 </div>
                 <div class="actions-row">
                   <button type="button" id="btn-gen-tec" class="btn btn-amber">+ Gerar Código Técnico</button>
                   <button type="button" id="btn-gen-adm" class="btn btn-amber">+ Gerar Código Administração</button>
                 </div>
               </div>
               ${
                 inviteCodes.length === 0
                   ? '<div class="cell-sub">Nenhum código de convite gerado ainda.</div>'
                   : `<div class="table-wrap">
                        <table>
                          <thead><tr><th>Código</th><th>Perfil</th><th>Status</th><th>Expira em</th><th>Ações</th></tr></thead>
                          <tbody>${inviteRows}</tbody>
                        </table>
                      </div>`
               }
             </div>`
          : ''
      }

      <div class="card">
        <div class="toolbar">
          <div>
            <strong style="color:#0F2A4A;">Equipe Autorizada (${teamMembers.length})</strong>
          </div>
          ${
            isFullAdmin
              ? `<form id="add-member-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                   <input name="name" placeholder="Nome" required style="padding:8px 10px;border:1px solid #CBD5E1;border-radius:8px;font-size:13px;" />
                   <input name="email" type="email" placeholder="email@gmail.com" required style="padding:8px 10px;border:1px solid #CBD5E1;border-radius:8px;font-size:13px;" />
                   <select name="role" style="padding:8px 10px;border:1px solid #CBD5E1;border-radius:8px;font-size:13px;">
                     <option value="TECHNICIAN">Técnico</option>
                     <option value="SECRETARY">Administração</option>
                   </select>
                   <button type="submit" class="btn btn-amber btn-sm">+ Autorizar E-mail</button>
                 </form>`
              : ''
          }
        </div>
        ${
          teamMembers.length === 0
            ? '<div class="empty-state"><h4>Nenhum membro autorizado cadastrado</h4></div>'
            : `<div class="table-wrap">
                 <table>
                   <thead><tr><th>Membro</th><th>Perfil</th><th>Status</th><th>Ações</th></tr></thead>
                   <tbody>${teamRows}</tbody>
                 </table>
               </div>`
        }
      </div>
    </div>
  `;

  container.querySelector('#btn-gen-tec')?.addEventListener('click', () => actions.onGenerateInvite('TECHNICIAN'));
  container.querySelector('#btn-gen-adm')?.addEventListener('click', () => actions.onGenerateInvite('SECRETARY'));
  container.querySelectorAll('[data-copy-code]').forEach((btn) =>
    btn.addEventListener('click', () => actions.onCopyInvite(btn.dataset.copyCode))
  );
  container.querySelectorAll('[data-delete-code]').forEach((btn) =>
    btn.addEventListener('click', () => actions.onDeleteInvite(btn.dataset.deleteCode))
  );
  container.querySelector('#add-member-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await actions.onAddMember({
      name: String(fd.get('name') || '').trim(),
      email: String(fd.get('email') || '').trim().toLowerCase(),
      role: String(fd.get('role') || 'TECHNICIAN')
    });
    e.target.reset();
  });
  container.querySelectorAll('[data-toggle-member]').forEach((btn) =>
    btn.addEventListener('click', () =>
      actions.onToggleMember(btn.dataset.toggleMember, btn.dataset.active === '1')
    )
  );
  container.querySelectorAll('[data-delete-member]').forEach((btn) =>
    btn.addEventListener('click', () => actions.onDeleteMember(btn.dataset.deleteMember))
  );
}

export function renderCentralsView(container, state) {
  const { installations, alterationLogs } = state;

  const instRows = installations
    .map(
      (i) => `
      <tr>
        <td>
          <div class="cell-main">${escapeHtml(i.clientName || 'Sem nome')}</div>
          <div class="cell-sub">${escapeHtml(i.installationLocation || '—')}</div>
        </td>
        <td class="mono">${escapeHtml(i.numeroSerie || '----')}</td>
        <td>
          <div>${escapeHtml(i.tipoAplicacao || 'DESLIZANTE')} • ${escapeHtml(i.motorTipo || 'TIPO_1')}</div>
          <div class="cell-sub">Trava/Relé: ${escapeHtml(i.travaReleMode || 'DESATIVADA')}</div>
        </td>
        <td>
          <div>Ab: ${i.velocidadeAbertura ?? 0}% | Fech: ${i.velocidadeFechamento ?? 0}% | Final: ${i.velocidadeFinal ?? 0}%</div>
          <div class="cell-sub">Pausa: ${i.pausaLigada ? `${i.tempoPausa ?? 5}s` : 'Desativada'}</div>
        </td>
        <td>
          <div>${escapeHtml(i.technicianEmail || '—')}</div>
          <div class="cell-sub">${formatTimestamp(i.timestamp)}</div>
        </td>
      </tr>`
    )
    .join('');

  const logRows = alterationLogs
    .map(
      (l) => `
      <tr>
        <td>${formatTimestamp(l.timestamp)}</td>
        <td>
          <div class="cell-main">${escapeHtml(l.actionTitle || l.action || 'Alteração')}</div>
          <div class="cell-sub">${escapeHtml(l.summary || '')}</div>
        </td>
        <td>${escapeHtml(l.userEmail || l.email || '—')}</td>
        <td>${escapeHtml(l.deviceName || 'Central Eletrônica')}</td>
      </tr>`
    )
    .join('');

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px;">
      <div class="card">
        <div class="toolbar">
          <strong style="color:#0F2A4A;">Backups das Centrais Eletrônicas (${installations.length})</strong>
          <span class="cell-sub">Programação via Bluetooth é feita no celular em campo; aqui você consulta os backups na nuvem.</span>
        </div>
        ${
          installations.length === 0
            ? '<div class="empty-state"><h4>Nenhum backup de central salvo na nuvem</h4></div>'
            : `<div class="table-wrap">
                 <table>
                   <thead><tr><th>Cliente / Local</th><th>Nº Série</th><th>Aplicação / Motor</th><th>Velocidades / Pausa</th><th>Salvo por</th></tr></thead>
                   <tbody>${instRows}</tbody>
                 </table>
               </div>`
        }
      </div>

      <div class="card">
        <div class="toolbar">
          <strong style="color:#0F2A4A;">Histórico de Alterações nas Centrais (${alterationLogs.length})</strong>
        </div>
        ${
          alterationLogs.length === 0
            ? '<div class="empty-state"><h4>Nenhum registro de auditoria encontrado</h4></div>'
            : `<div class="table-wrap">
                 <table>
                   <thead><tr><th>Data / Hora</th><th>Ação e Resumo</th><th>Usuário</th><th>Central</th></tr></thead>
                   <tbody>${logRows}</tbody>
                 </table>
               </div>`
        }
      </div>
    </div>
  `;
}
