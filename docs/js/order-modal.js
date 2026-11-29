import {
  STATUS_META,
  computeOrderTotals,
  escapeHtml,
  formatBRL,
  generateNextOrderId,
  nowBrTime,
  todayBrDate
} from './utils.js';

function createEmptyDoor() {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
    locationName: '',
    equipmentBrand: '',
    doorType: 'Deslizante Automática 1 Folha',
    motorModel: 'Central DC 24V com Nobreak',
    dimensions: '3.20m x 2.40m',
    tagId: '',
    checklist: {
      safetySensors: 'OK',
      antiCrushSystem: 'OK',
      beltsAndPulleys: 'OK',
      railsAndRollers: 'OK',
      backupBatteryNobreak: 'OK',
      limitSwitchAndSpeed: 'OK',
      controlBoardWiring: 'OK'
    },
    diagnosis: '',
    technicalDescription: '',
    parts: [],
    laborPrice: 0
  };
}

export function openOrderModal({
  existingOrder,
  allOrders,
  customers,
  technicianDefault,
  onSave,
  onClose
}) {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;

  const draft = existingOrder
    ? JSON.parse(JSON.stringify(existingOrder))
    : {
        id: generateNextOrderId(allOrders),
        clientName: '',
        clientDocument: '',
        clientPhone: '',
        clientAddress: '',
        clientCity: '',
        clientState: 'SP',
        reportedDefect: '',
        technicianName: technicianDefault || 'Click Door',
        serviceDate: todayBrDate(),
        startTime: nowBrTime(),
        endTime: '',
        status: 'IN_PROGRESS',
        technicalDescription: '',
        parts: [],
        laborPrice: 0,
        additionalNotes: '',
        warrantyTerms: 'Garantia legal de 90 dias nas peças e serviços executados.',
        technicianSignatureBase64: '',
        customerSignatureBase64: '',
        customerSignerName: '',
        customerSignerDocument: '',
        discountedTotal: null,
        quoteValidityDays: 15,
        createdAt: Date.now(),
        isSynced: true,
        doors: [createEmptyDoor()]
      };

  if (!draft.doors || draft.doors.length === 0) {
    draft.doors = [createEmptyDoor()];
  }

  function render() {
    const isEstimate = draft.status === 'ESTIMATE';
    const totals = computeOrderTotals(draft);
    const customerOptions = (customers || [])
      .map(
        (c) =>
          `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)} ${c.document ? `(${escapeHtml(c.document)})` : ''}</option>`
      )
      .join('');

    const statusOptions = Object.entries(STATUS_META)
      .map(
        ([key, meta]) =>
          `<option value="${key}" ${draft.status === key ? 'selected' : ''}>${escapeHtml(meta.label)}</option>`
      )
      .join('');

    const modalTitle = isEstimate
      ? existingOrder
        ? `Editar Orçamento ${escapeHtml(draft.id)}`
        : `Novo Orçamento (${escapeHtml(draft.id)})`
      : existingOrder
        ? `Editar O.S. ${escapeHtml(draft.id)}`
        : `Nova O.S. (${escapeHtml(draft.id)})`;

    const doorsHtml = draft.doors
      .map((door, dIdx) => {
        const partsHtml = (door.parts || [])
          .map(
            (part, pIdx) => `
            <div class="grid-4" style="align-items:end;background:#fff;padding:8px;border:1px solid #E2E8F0;border-radius:8px;">
              <label class="field" style="grid-column:span 2;">
                <span>Descrição da Peça</span>
                <input data-door-part="${dIdx}:${pIdx}:description" value="${escapeHtml(part.description)}" placeholder="Ex: Roldana Nylon 60mm" />
              </label>
              <label class="field">
                <span>Qtd</span>
                <input type="number" min="1" data-door-part="${dIdx}:${pIdx}:quantity" value="${Number(part.quantity) || 1}" />
              </label>
              <div style="display:flex;gap:6px;align-items:end;">
                <label class="field" style="flex:1;">
                  <span>Unit. (R$)</span>
                  <input type="number" step="0.01" min="0" data-door-part="${dIdx}:${pIdx}:unitPrice" value="${Number(part.unitPrice) || 0}" />
                </label>
                <button type="button" class="btn btn-danger-light btn-sm" data-remove-part="${dIdx}:${pIdx}" title="Remover peça">✕</button>
              </div>
            </div>`
          )
          .join('');

        return `
          <div class="sub-card">
            <div class="sub-card-head">
              <div class="sub-card-title">Equipamento #${dIdx + 1}</div>
              ${
                draft.doors.length > 1
                  ? `<button type="button" class="btn btn-danger-light btn-sm" data-remove-door="${dIdx}">Remover Equipamento</button>`
                  : ''
              }
            </div>
            <div class="grid-3">
              <label class="field">
                <span>Local / Identificação</span>
                <input data-door-field="${dIdx}:locationName" value="${escapeHtml(door.locationName)}" placeholder="Ex: Entrada Principal" />
              </label>
              <label class="field">
                <span>Marca / Fabricante</span>
                <input data-door-field="${dIdx}:equipmentBrand" value="${escapeHtml(door.equipmentBrand)}" placeholder="Ex: PPA, Ditec, Dorma" />
              </label>
              <label class="field">
                <span>Tipo de Equipamento / Porta</span>
                <input data-door-field="${dIdx}:doorType" value="${escapeHtml(door.doorType)}" />
              </label>
            </div>
            <div class="grid-3">
              <label class="field">
                <span>Motor / Central</span>
                <input data-door-field="${dIdx}:motorModel" value="${escapeHtml(door.motorModel)}" />
              </label>
              <label class="field">
                <span>Dimensões (Vão)</span>
                <input data-door-field="${dIdx}:dimensions" value="${escapeHtml(door.dimensions)}" />
              </label>
              <label class="field">
                <span>Mão de Obra deste Equipamento (R$)</span>
                <input type="number" step="0.01" min="0" data-door-field="${dIdx}:laborPrice" value="${Number(door.laborPrice) || 0}" />
              </label>
            </div>
            <div class="grid-2">
              <label class="field">
                <span>Diagnóstico Técnico</span>
                <textarea data-door-field="${dIdx}:diagnosis" rows="2">${escapeHtml(door.diagnosis)}</textarea>
              </label>
              <label class="field">
                <span>Serviços Executados / Propostos</span>
                <textarea data-door-field="${dIdx}:technicalDescription" rows="2">${escapeHtml(door.technicalDescription)}</textarea>
              </label>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:12.5px;color:#0F2A4A;">Peças deste Equipamento (${(door.parts || []).length})</strong>
              <button type="button" class="btn btn-amber btn-sm" data-add-part="${dIdx}">+ Adicionar Peça</button>
            </div>
            ${partsHtml}
          </div>`;
      })
      .join('');

    modalRoot.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <h3>${modalTitle}</h3>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-close-modal">✕ Fechar</button>
        </div>
        <form id="order-form" class="modal-body">
          <!-- CARD: FINALIDADE DESTE REGISTRO (IDÊNTICO AO ANDROID) -->
          <div class="sub-card" style="background:#FFFFFF;">
            <div>
              <div class="sub-card-title">Finalidade deste Registro</div>
              <div style="font-size:12px;color:#64748B;margin-top:3px;">
                Selecione se deseja registrar um Orçamento inicial ou abrir uma O.S. de execução:
              </div>
            </div>

            <div class="doc-type-grid">
              <button type="button" id="btn-doc-type-estimate" class="doc-type-btn ${isEstimate ? 'active-estimate' : ''}">
                <span>📄</span>
                <span>Orçamento Inicial</span>
              </button>
              <button type="button" id="btn-doc-type-os" class="doc-type-btn ${!isEstimate ? 'active-os' : ''}">
                <span>🔧</span>
                <span>Ordem de Serviço</span>
              </button>
            </div>

            <div class="doc-type-divider"></div>

            <div class="grid-4">
              <label class="field">
                <span>${isEstimate ? 'Número do Orçamento *' : 'Número da O.S. *'}</span>
                <input name="id" class="mono" value="${escapeHtml(draft.id)}" placeholder="${isEstimate ? 'Ex: CD-26-0044 ou ORC-101' : 'Ex: CD-26-0044 ou OS-150'}" required />
              </label>
              <label class="field">
                <span>Status</span>
                <select name="status">${statusOptions}</select>
              </label>
              <label class="field">
                <span>Data</span>
                <input name="serviceDate" value="${escapeHtml(draft.serviceDate)}" placeholder="dd/mm/aaaa" />
              </label>
              <label class="field">
                <span>Técnico Responsável</span>
                <input name="technicianName" value="${escapeHtml(draft.technicianName)}" />
              </label>
            </div>
          </div>

          <div class="sub-card">
            <div class="sub-card-head">
              <div class="sub-card-title">Dados do Cliente</div>
              ${
                customers && customers.length > 0
                  ? `<select id="customer-autofill" style="padding:6px 10px;border-radius:8px;border:1px solid #CBD5E1;font-size:12px;">
                       <option value="">⚡ Preencher de cliente cadastrado...</option>
                       ${customerOptions}
                     </select>`
                  : ''
              }
            </div>
            <div class="grid-3">
              <label class="field" style="grid-column:span 2;">
                <span>Nome / Razão Social *</span>
                <input name="clientName" value="${escapeHtml(draft.clientName)}" required placeholder="Nome do cliente ou empresa" />
              </label>
              <label class="field">
                <span>CNPJ / CPF</span>
                <input name="clientDocument" value="${escapeHtml(draft.clientDocument)}" placeholder="00.000.000/0000-00" />
              </label>
            </div>
            <div class="grid-4">
              <label class="field">
                <span>WhatsApp / Telefone</span>
                <input name="clientPhone" value="${escapeHtml(draft.clientPhone)}" placeholder="(11) 99999-9999" />
              </label>
              <label class="field" style="grid-column:span 2;">
                <span>Endereço</span>
                <input name="clientAddress" value="${escapeHtml(draft.clientAddress)}" placeholder="Rua, número, bairro" />
              </label>
              <label class="field">
                <span>Cidade / UF</span>
                <div style="display:flex;gap:6px;">
                  <input name="clientCity" value="${escapeHtml(draft.clientCity)}" placeholder="Cidade" style="flex:1;min-width:0;" />
                  <input name="clientState" value="${escapeHtml(draft.clientState)}" placeholder="SP" style="width:58px;" />
                </div>
              </label>
            </div>
            <label class="field">
              <span>Defeito Relatado pelo Cliente</span>
              <input name="reportedDefect" value="${escapeHtml(draft.reportedDefect)}" placeholder="Descrição do problema relatado" />
            </label>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:14px;color:#0F2A4A;">Equipamentos (${draft.doors.length})</strong>
            <button type="button" class="btn btn-amber btn-sm" id="btn-add-door">+ Adicionar Equipamento</button>
          </div>

          ${doorsHtml}

          <div class="sub-card">
            <div class="sub-card-title">Fechamento, Horário e Valores</div>
            <div class="grid-4">
              <label class="field">
                <span>Hora Início</span>
                <input name="startTime" value="${escapeHtml(draft.startTime)}" placeholder="09:00" />
              </label>
              <label class="field">
                <span>Hora Fim</span>
                <input name="endTime" value="${escapeHtml(draft.endTime)}" placeholder="11:30" />
              </label>
              <label class="field">
                <span>Mão de Obra Geral (R$)</span>
                <input type="number" step="0.01" min="0" name="laborPrice" value="${Number(draft.laborPrice) || 0}" />
              </label>
              <label class="field">
                <span>Total c/ Desconto (opcional)</span>
                <input type="number" step="0.01" min="0" name="discountedTotal" value="${draft.discountedTotal || ''}" placeholder="Vazio = sem desconto" />
              </label>
            </div>
            <div class="grid-3">
              <label class="field">
                <span>Nome do Responsável (Assinatura)</span>
                <input name="customerSignerName" value="${escapeHtml(draft.customerSignerName)}" />
              </label>
              <label class="field">
                <span>RG / CPF do Assinante</span>
                <input name="customerSignerDocument" value="${escapeHtml(draft.customerSignerDocument)}" />
              </label>
              <label class="field">
                <span>Validade do Orçamento (dias)</span>
                <input type="number" min="1" name="quoteValidityDays" value="${Number(draft.quoteValidityDays) || 15}" />
              </label>
            </div>
            <label class="field">
              <span>Observações Técnicas Gerais</span>
              <textarea name="technicalDescription" rows="2">${escapeHtml(draft.technicalDescription)}</textarea>
            </label>
            ${
              draft.customerSignatureBase64
                ? `<div>
                     <div style="font-size:12px;font-weight:700;color:#166534;margin-bottom:4px;">🔒 Assinatura do Cliente capturada em campo (protegida)</div>
                     <div class="sig-preview-box"><img src="data:image/png;base64,${draft.customerSignatureBase64}" alt="Assinatura" /></div>
                   </div>`
                : ''
            }
            <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid #CBD5E1;">
              <div style="font-size:12.5px;color:#475569;">
                Peças: <strong>${formatBRL(totals.partsTotal)}</strong> • Mão de obra: <strong>${formatBRL(totals.laborTotal)}</strong>
              </div>
              <div style="font-size:18px;font-weight:800;color:#0F2A4A;">
                Total: <span id="live-order-total">${formatBRL(totals.effectiveTotal)}</span>
              </div>
            </div>
          </div>
        </form>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="btn-cancel-modal">Cancelar</button>
          <button type="submit" form="order-form" class="btn btn-amber" id="btn-save-order">Salvar e Sincronizar</button>
        </div>
      </div>
    `;

    modalRoot.classList.remove('hidden');

    const form = modalRoot.querySelector('#order-form');
    const syncTopFields = () => {
      const fd = new FormData(form);
      draft.id = String(fd.get('id') || '').trim().toUpperCase() || draft.id;
      draft.status = String(fd.get('status') || 'IN_PROGRESS');
      draft.serviceDate = String(fd.get('serviceDate') || '');
      draft.technicianName = String(fd.get('technicianName') || '');
      draft.clientName = String(fd.get('clientName') || '');
      draft.clientDocument = String(fd.get('clientDocument') || '');
      draft.clientPhone = String(fd.get('clientPhone') || '');
      draft.clientAddress = String(fd.get('clientAddress') || '');
      draft.clientCity = String(fd.get('clientCity') || '');
      draft.clientState = String(fd.get('clientState') || '');
      draft.reportedDefect = String(fd.get('reportedDefect') || '');
      draft.startTime = String(fd.get('startTime') || '');
      draft.endTime = String(fd.get('endTime') || '');
      draft.laborPrice = Number(fd.get('laborPrice')) || 0;
      const disc = Number(fd.get('discountedTotal'));
      draft.discountedTotal = disc > 0 ? disc : null;
      draft.customerSignerName = String(fd.get('customerSignerName') || '');
      draft.customerSignerDocument = String(fd.get('customerSignerDocument') || '');
      draft.quoteValidityDays = Number(fd.get('quoteValidityDays')) || 15;
      draft.technicalDescription = String(fd.get('technicalDescription') || '');
    };

    const updateLiveTotal = () => {
      const el = modalRoot.querySelector('#live-order-total');
      if (el) el.textContent = formatBRL(computeOrderTotals(draft).effectiveTotal);
    };

    modalRoot.querySelector('#btn-doc-type-estimate')?.addEventListener('click', () => {
      syncTopFields();
      draft.status = 'ESTIMATE';
      render();
    });

    modalRoot.querySelector('#btn-doc-type-os')?.addEventListener('click', () => {
      syncTopFields();
      if (draft.status === 'ESTIMATE') {
        draft.status = 'IN_PROGRESS';
      }
      render();
    });

    form.querySelector('select[name="status"]')?.addEventListener('change', (e) => {
      syncTopFields();
      draft.status = e.target.value;
      render();
    });

    form.addEventListener('input', (e) => {
      const target = e.target;
      if (target.name === 'id') {
        target.value = target.value.toUpperCase();
      }
      if (target.dataset.doorField) {
        const [idxStr, key] = target.dataset.doorField.split(':');
        const idx = Number(idxStr);
        draft.doors[idx][key] = key === 'laborPrice' ? Number(target.value) || 0 : target.value;
      } else if (target.dataset.doorPart) {
        const [dIdx, pIdx, key] = target.dataset.doorPart.split(':');
        const p = draft.doors[Number(dIdx)].parts[Number(pIdx)];
        p[key] = key === 'description' ? target.value : Number(target.value) || 0;
      } else {
        syncTopFields();
      }
      updateLiveTotal();
    });

    const autofill = modalRoot.querySelector('#customer-autofill');
    if (autofill) {
      autofill.addEventListener('change', () => {
        const found = (customers || []).find((c) => c.name === autofill.value);
        if (!found) return;
        syncTopFields();
        draft.clientName = found.name || '';
        draft.clientDocument = found.document || '';
        draft.clientPhone = found.phone || '';
        draft.clientAddress = found.address || '';
        draft.clientCity = found.city || '';
        draft.clientState = found.state || '';
        if (found.registeredDoors && found.registeredDoors.length > 0 && !existingOrder) {
          draft.doors = JSON.parse(JSON.stringify(found.registeredDoors));
        }
        render();
      });
    }

    modalRoot.querySelector('#btn-add-door')?.addEventListener('click', () => {
      syncTopFields();
      draft.doors.push(createEmptyDoor());
      render();
    });

    modalRoot.querySelectorAll('[data-remove-door]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncTopFields();
        draft.doors.splice(Number(btn.dataset.removeDoor), 1);
        render();
      });
    });

    modalRoot.querySelectorAll('[data-add-part]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncTopFields();
        const dIdx = Number(btn.dataset.addPart);
        draft.doors[dIdx].parts = draft.doors[dIdx].parts || [];
        draft.doors[dIdx].parts.push({
          id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
          description: '',
          quantity: 1,
          unitPrice: 0
        });
        render();
      });
    });

    modalRoot.querySelectorAll('[data-remove-part]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncTopFields();
        const [dIdx, pIdx] = btn.dataset.removePart.split(':').map(Number);
        draft.doors[dIdx].parts.splice(pIdx, 1);
        render();
      });
    });

    const closeAll = () => {
      modalRoot.classList.add('hidden');
      modalRoot.innerHTML = '';
      if (onClose) onClose();
    };

    modalRoot.querySelector('#btn-close-modal')?.addEventListener('click', closeAll);
    modalRoot.querySelector('#btn-cancel-modal')?.addEventListener('click', closeAll);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncTopFields();
      if (!draft.clientName.trim()) return;
      const btn = modalRoot.querySelector('#btn-save-order');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Salvando...';
      }
      try {
        await onSave(draft, existingOrder ? existingOrder.id : null);
        closeAll();
      } catch (err) {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Salvar e Sincronizar';
        }
        alert(`Erro ao salvar O.S.: ${err?.message || err}`);
      }
    });
  }

  render();
}

export function openCustomerModal({ existingCustomer, onSave }) {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;

  const draft = existingCustomer
    ? JSON.parse(JSON.stringify(existingCustomer))
    : {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        name: '',
        document: '',
        phone: '',
        address: '',
        city: '',
        state: 'SP',
        registeredDoors: [],
        lastServiceDate: todayBrDate()
      };

  modalRoot.innerHTML = `
    <div class="modal-box modal-sm">
      <div class="modal-header">
        <h3>${existingCustomer ? 'Editar Cliente' : 'Novo Cliente'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-close-cust">✕</button>
      </div>
      <form id="customer-form" class="modal-body">
        <label class="field">
          <span>Nome / Razão Social *</span>
          <input name="name" value="${escapeHtml(draft.name)}" required />
        </label>
        <div class="grid-2">
          <label class="field">
            <span>CNPJ / CPF</span>
            <input name="document" value="${escapeHtml(draft.document)}" />
          </label>
          <label class="field">
            <span>Telefone / WhatsApp</span>
            <input name="phone" value="${escapeHtml(draft.phone)}" />
          </label>
        </div>
        <label class="field">
          <span>Endereço</span>
          <input name="address" value="${escapeHtml(draft.address)}" />
        </label>
        <div class="grid-2">
          <label class="field">
            <span>Cidade</span>
            <input name="city" value="${escapeHtml(draft.city)}" />
          </label>
          <label class="field">
            <span>UF</span>
            <input name="state" value="${escapeHtml(draft.state)}" />
          </label>
        </div>
      </form>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" id="btn-cancel-cust">Cancelar</button>
        <button type="submit" form="customer-form" class="btn btn-amber" id="btn-save-cust">Salvar Cliente</button>
      </div>
    </div>
  `;

  modalRoot.classList.remove('hidden');
  const closeAll = () => {
    modalRoot.classList.add('hidden');
    modalRoot.innerHTML = '';
  };

  modalRoot.querySelector('#btn-close-cust')?.addEventListener('click', closeAll);
  modalRoot.querySelector('#btn-cancel-cust')?.addEventListener('click', closeAll);

  modalRoot.querySelector('#customer-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    draft.name = String(fd.get('name') || '').trim();
    draft.document = String(fd.get('document') || '').trim();
    draft.phone = String(fd.get('phone') || '').trim();
    draft.address = String(fd.get('address') || '').trim();
    draft.city = String(fd.get('city') || '').trim();
    draft.state = String(fd.get('state') || '').trim();
    if (!draft.name) return;
    await onSave(draft);
    closeAll();
  });
}
