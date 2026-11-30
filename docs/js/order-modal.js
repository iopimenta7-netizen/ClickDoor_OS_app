import {
  EQUIPMENT_TYPES,
  STATUS_META,
  buildWhatsAppUrl,
  computeOrderTotals,
  escapeHtml,
  formatBRL,
  formatBRLInput,
  generateNextOrderId,
  isNewEquipmentEstimate,
  maskBRLInputElement,
  nowBrTime,
  parseBRLInput,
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
    glassAndFinish: '',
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
  onPrint,
  onDelete,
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
        estimateType: 'MAINTENANCE',
        deliveryTerm: '',
        paymentTerms: '',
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

  if (!draft.estimateType) draft.estimateType = 'MAINTENANCE';
  if (draft.deliveryTerm === undefined) draft.deliveryTerm = '';
  if (draft.paymentTerms === undefined) draft.paymentTerms = '';
  if (!draft.doors || draft.doors.length === 0) {
    draft.doors = [createEmptyDoor()];
  }

  let simulatedDiscountPct = '';
  const customTypeDoors = new Set();

  function render(options = {}) {
    const prevScrollTop = modalRoot.querySelector('.modal-body')?.scrollTop ?? 0;
    const isEstimate = draft.status === 'ESTIMATE';
    const isNewEquip = isNewEquipmentEstimate(draft);
    const isMaintEstimate = isEstimate && !isNewEquip;
    const totals = computeOrderTotals(draft);
    const doorCount = draft.doors.length;
    const equipLabel = doorCount === 1 ? '1 equipamento' : `${doorCount} equipamentos`;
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

    const clientSuffix = draft.clientName ? ` — ${escapeHtml(draft.clientName)}` : '';
    const modalTitle = isNewEquip
      ? existingOrder
        ? `Orçamento Equip. Novo ${escapeHtml(draft.id)}${clientSuffix}`
        : `Novo Orçamento — Equipamento Novo (${escapeHtml(draft.id)})`
      : isEstimate
        ? existingOrder
          ? `Orçamento Manutenção ${escapeHtml(draft.id)}${clientSuffix}`
          : `Novo Orçamento — Manutenção (${escapeHtml(draft.id)})`
        : existingOrder
          ? `O.S. ${escapeHtml(draft.id)}${clientSuffix}`
          : `Nova O.S. (${escapeHtml(draft.id)})`;

    const doorsHtml = draft.doors
      .map((door, dIdx) => {
        const doorParts = door.parts || [];
        const doorKey = door.id || String(dIdx);
        const currentType = String(door.doorType || '').trim();
        const isStandardType = EQUIPMENT_TYPES.includes(currentType);
        const isOtherType =
          customTypeDoors.has(doorKey) || (!isStandardType && currentType.length > 0);
        const selectedDropdownVal = isStandardType
          ? currentType
          : isOtherType
            ? '__OTHER__'
            : EQUIPMENT_TYPES[0];

        const doorTypeOptionsHtml = [
          ...EQUIPMENT_TYPES.map(
            (t) =>
              `<option value="${escapeHtml(t)}" ${selectedDropdownVal === t ? 'selected' : ''}>${escapeHtml(t)}</option>`
          ),
          `<option value="__OTHER__" ${selectedDropdownVal === '__OTHER__' ? 'selected' : ''}>Outro (especificar)</option>`
        ].join('');

        const partsRowsHtml = doorParts
          .map(
            (part, pIdx) => `
            <div class="parts-table-row">
              <input type="text" data-door-part="${dIdx}:${pIdx}:description" value="${escapeHtml(part.description)}" placeholder="${isNewEquip ? 'Ex: Kit Automatizador / Sensor / Nobreak' : 'Ex: Roldana Nylon 60mm'}" aria-label="${isNewEquip ? 'Descrição do Item' : 'Descrição da Peça'}" />
              <input type="number" min="1" data-door-part="${dIdx}:${pIdx}:quantity" value="${Number(part.quantity) || 1}" aria-label="Quantidade" />
              <input type="text" inputmode="numeric" data-currency="brl" data-door-part="${dIdx}:${pIdx}:unitPrice" value="${formatBRLInput(part.unitPrice)}" placeholder="R$ 0,00" aria-label="Valor Unitário (R$)" />
              <button type="button" class="btn btn-danger-light btn-icon-trash" data-remove-part="${dIdx}:${pIdx}" title="Remover item" aria-label="Remover item">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6"></path>
                  <path d="M14 11v6"></path>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                </svg>
              </button>
            </div>`
          )
          .join('');

        const partsSectionHtml =
          doorParts.length > 0
            ? `<div class="parts-table">
                 <div class="parts-table-header">
                   <span>${isNewEquip ? 'Equipamento / Acessório Incluso' : 'Descrição da Peça'}</span>
                   <span>Qtd</span>
                   <span>Valor (R$)</span>
                   <span></span>
                 </div>
                 ${partsRowsHtml}
               </div>`
            : '';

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
                <select data-door-type-select="${dIdx}">${doorTypeOptionsHtml}</select>
                ${
                  isOtherType
                    ? `<input data-door-field="${dIdx}:doorType" value="${escapeHtml(isStandardType ? '' : door.doorType)}" placeholder="Especifique o tipo de equipamento" style="margin-top:6px;" />`
                    : ''
                }
              </label>
            </div>
            <div class="grid-3">
              <label class="field">
                <span>${isNewEquip ? 'Modelo do Automatizador / Central' : 'Motor / Central'}</span>
                <input data-door-field="${dIdx}:motorModel" value="${escapeHtml(door.motorModel)}" />
              </label>
              <label class="field">
                <span>Dimensões (Vão)</span>
                <input data-door-field="${dIdx}:dimensions" value="${escapeHtml(door.dimensions)}" />
              </label>
              <label class="field">
                <span>${isNewEquip ? 'Instalação deste Equipamento (R$)' : 'Mão de Obra deste Equipamento (R$)'}</span>
                <input type="text" inputmode="numeric" data-currency="brl" data-door-field="${dIdx}:laborPrice" value="${formatBRLInput(door.laborPrice)}" placeholder="R$ 0,00" />
              </label>
            </div>
            ${
              isNewEquip
                ? `<label class="field">
                     <span>Folhas / Vidro / Acabamento</span>
                     <input data-door-field="${dIdx}:glassAndFinish" value="${escapeHtml(door.glassAndFinish || '')}" placeholder="Ex: Vidro temperado 10mm incolor, perfil alumínio preto (ou fornecido pelo cliente)" />
                   </label>
                   <label class="field">
                     <span>Especificações Técnicas / Detalhes da Instalação</span>
                     <textarea data-door-field="${dIdx}:technicalDescription" rows="2" placeholder="Detalhes construtivos, acionamento, sensores inclusos, etc.">${escapeHtml(door.technicalDescription)}</textarea>
                   </label>`
                : `<div class="grid-2">
                     <label class="field">
                       <span>Diagnóstico Técnico</span>
                       <textarea data-door-field="${dIdx}:diagnosis" rows="2">${escapeHtml(door.diagnosis)}</textarea>
                     </label>
                     <label class="field">
                       <span>Serviços Executados / Propostos</span>
                       <textarea data-door-field="${dIdx}:technicalDescription" rows="2">${escapeHtml(door.technicalDescription)}</textarea>
                     </label>
                   </div>`
            }
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:12.5px;color:#0F2A4A;">${
                isNewEquip
                  ? `Equipamentos, Kit e Acessórios Inclusos (${doorParts.length})`
                  : `Peças deste Equipamento (${doorParts.length})`
              }</strong>
              <button type="button" class="btn btn-amber btn-sm" data-add-part="${dIdx}">${isNewEquip ? '+ Adicionar Item' : '+ Adicionar Peça'}</button>
            </div>
            ${partsSectionHtml}
          </div>`;
      })
      .join('');

    const quickActionsBarHtml = existingOrder
      ? `
        <div class="modal-actions-bar">
          <span class="modal-actions-label">Ações rápidas:</span>
          <div class="modal-actions-group">
            ${
              onPrint
                ? `<button type="button" class="btn btn-amber btn-sm" id="btn-modal-print-pdf" title="Imprimir ou Salvar PDF">📄 PDF</button>`
                : ''
            }
            <button type="button" class="btn btn-whatsapp btn-sm" id="btn-modal-whatsapp" title="Enviar resumo via WhatsApp Web">WhatsApp</button>
            ${
              onDelete
                ? `<button type="button" class="btn btn-danger-light btn-sm" id="btn-modal-delete-order" title="Excluir registro">🗑 Excluir ${isEstimate ? 'Orçamento' : 'O.S.'}</button>`
                : ''
            }
          </div>
        </div>`
      : '';

    modalRoot.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <h3>${modalTitle}</h3>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-close-modal">✕ Fechar</button>
        </div>
        ${quickActionsBarHtml}
        <form id="order-form" class="modal-body">
          <!-- CARD: FINALIDADE DESTE REGISTRO -->
          <div class="sub-card" style="background:#FFFFFF;">
            <div>
              <div class="sub-card-title">Finalidade deste Registro</div>
              <div style="font-size:12px;color:#64748B;margin-top:3px;">
                Selecione se deseja registrar um Orçamento de Manutenção, um Orçamento de Equipamento Novo ou uma Ordem de Serviço:
              </div>
            </div>

            <div class="doc-type-grid">
              <button type="button" id="btn-doc-type-estimate" class="doc-type-btn ${isMaintEstimate ? 'active-estimate' : ''}">
                <span>📄</span>
                <span>Orçamento — Manutenção</span>
              </button>
              <button type="button" id="btn-doc-type-new-equip" class="doc-type-btn ${isNewEquip ? 'active-new-equipment' : ''}">
                <span>✨</span>
                <span>Orçamento — Equip. Novo</span>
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
                <span>${isNewEquip ? 'Consultor / Técnico' : 'Técnico Responsável'}</span>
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
              <span>${isNewEquip ? 'Escopo / Referência do Projeto' : 'Defeito Relatado pelo Cliente'}</span>
              <input name="reportedDefect" value="${escapeHtml(draft.reportedDefect)}" placeholder="${isNewEquip ? 'Ex: Fornecimento e instalação de porta automática na entrada principal' : 'Descrição do problema relatado'}" />
            </label>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:14px;color:#0F2A4A;">Equipamentos (${doorCount})</strong>
            <button type="button" class="btn btn-amber btn-sm" id="btn-add-door">+ Adicionar Equipamento</button>
          </div>

          ${doorsHtml}

          <!-- CARD: FECHAMENTO / CONDIÇÕES COMERCIAIS E RESPONSÁVEL -->
          <div class="sub-card">
            <div class="sub-card-title">${isNewEquip ? 'Condições Comerciais e Responsável' : 'Fechamento, Horário e Responsável'}</div>
            ${
              isNewEquip
                ? `<div class="grid-3">
                     <label class="field">
                       <span>Prazo de Entrega / Instalação</span>
                       <input name="deliveryTerm" value="${escapeHtml(draft.deliveryTerm)}" placeholder="Ex: 15 dias úteis após aprovação" />
                     </label>
                     <label class="field">
                       <span>Condições de Pagamento</span>
                       <input name="paymentTerms" value="${escapeHtml(draft.paymentTerms)}" placeholder="Ex: 50% sinal + 50% na entrega" />
                     </label>
                     <label class="field">
                       <span>Validade da Proposta (dias)</span>
                       <input type="number" min="1" name="quoteValidityDays" value="${Number(draft.quoteValidityDays) || 15}" />
                     </label>
                   </div>`
                : `<div class="grid-3">
                     <label class="field">
                       <span>Hora Início</span>
                       <input name="startTime" value="${escapeHtml(draft.startTime)}" placeholder="09:00" />
                     </label>
                     <label class="field">
                       <span>Hora Fim</span>
                       <input name="endTime" value="${escapeHtml(draft.endTime)}" placeholder="11:30" />
                     </label>
                     <label class="field">
                       <span>Validade do Orçamento (dias)</span>
                       <input type="number" min="1" name="quoteValidityDays" value="${Number(draft.quoteValidityDays) || 15}" />
                     </label>
                   </div>`
            }
            <div class="grid-2">
              <label class="field">
                <span>${isNewEquip ? 'Responsável pela Aprovação / Contato' : 'Nome do Responsável no Local'}</span>
                <input name="customerSignerName" value="${escapeHtml(draft.customerSignerName)}" placeholder="${isNewEquip ? 'Quem receberá / aprovará a proposta' : 'Quem acompanhou / recebeu o serviço'}" />
              </label>
              <label class="field">
                <span>Documento (RG / CPF / Cargo)</span>
                <input name="customerSignerDocument" value="${escapeHtml(draft.customerSignerDocument)}" placeholder="Ex: RG, CPF ou Gerente / Síndico" />
              </label>
            </div>
            <label class="field">
              <span>${isNewEquip ? 'Observações / Pré-requisitos de Obra' : 'Observações Técnicas Gerais'}</span>
              <textarea name="technicalDescription" rows="2" placeholder="${isNewEquip ? 'Ex: Ponto de energia 220V próximo ao vão e acabamento de alvenaria por conta do cliente' : ''}">${escapeHtml(draft.technicalDescription)}</textarea>
            </label>
            ${
              draft.customerSignatureBase64
                ? `<div>
                     <div style="font-size:12px;font-weight:700;color:#166534;margin-bottom:4px;">🔒 Assinatura do Cliente capturada em campo (protegida)</div>
                     <div class="sig-preview-box"><img src="data:image/png;base64,${draft.customerSignatureBase64}" alt="Assinatura" /></div>
                   </div>`
                : ''
            }
          </div>

          <!-- CARD: MÃO DE OBRA TÉCNICA & RESUMO FINANCEIRO (IGUAL AO APP ANDROID) -->
          <div class="sub-card" style="background:#FFFFFF;">
            <div class="sub-card-title">${isNewEquip ? 'Instalação Técnica &amp; Resumo Financeiro da Proposta' : 'Mão de Obra Técnica &amp; Resumo Financeiro'}</div>

            <div id="fin-door-labor-notice" class="fin-labor-notice ${totals.hasDoorLabor ? '' : 'hidden'}">
              <div class="fin-labor-notice-title">
                ${isNewEquip ? 'Instalação por Equipamento' : 'Mão de Obra por Equipamento'}: <span id="fin-door-labor-notice-val">${formatBRL(totals.doorsLabor)}</span> (${equipLabel})
              </div>
              <div class="fin-labor-notice-sub">
                ${isNewEquip ? 'O valor da instalação foi individualizado em cada equipamento acima.' : 'A mão de obra foi individualizada em cada equipamento acima.'}
              </div>
            </div>

            <label id="fin-general-labor-field" class="field ${totals.hasDoorLabor ? 'hidden' : ''}">
              <span>${isNewEquip ? 'Valor da Instalação Técnica (R$)' : 'Valor Mão de Obra Técnica (R$)'}</span>
              <input type="text" inputmode="numeric" data-currency="brl" name="laborPrice" value="${formatBRLInput(draft.laborPrice)}" placeholder="R$ 0,00" />
            </label>

            <div class="financial-summary-box">
              <div class="fin-row">
                <span>${isNewEquip ? `Equipamentos, Kit &amp; Acessórios (${equipLabel}):` : `Peças dos Equipamentos (${equipLabel}):`}</span>
                <span id="fin-doors-parts">${formatBRL(totals.doorsParts)}</span>
              </div>
              <div id="fin-general-parts-row" class="fin-row ${totals.generalParts > 0 ? '' : 'hidden'}">
                <span>${isNewEquip ? 'Itens / Acessórios Gerais:' : 'Materiais Gerais / Insumos:'}</span>
                <span id="fin-general-parts">${formatBRL(totals.generalParts)}</span>
              </div>
              <div class="fin-row fin-row-bold">
                <span>${isNewEquip ? 'Subtotal Equipamentos &amp; Acessórios:' : 'Subtotal Peças &amp; Materiais:'}</span>
                <span id="fin-parts-subtotal">${formatBRL(totals.partsTotal)}</span>
              </div>
              <div class="fin-row">
                <span id="fin-labor-label">${
                  isNewEquip
                    ? totals.hasDoorLabor
                      ? 'Instalação Técnica (Equipamentos):'
                      : 'Instalação Técnica:'
                    : totals.hasDoorLabor
                      ? 'Mão de Obra Técnica (Equipamentos):'
                      : 'Mão de Obra Técnica:'
                }</span>
                <span id="fin-labor-value">${formatBRL(totals.laborTotal)}</span>
              </div>

              <div class="fin-divider"></div>

              <div class="fin-total-row">
                <span>TOTAL GERAL:</span>
                <span id="fin-raw-total" class="fin-amount">${formatBRL(totals.rawTotal)}</span>
              </div>

              <div id="fin-discounted-row" class="fin-discounted-row ${totals.hasDiscount ? '' : 'hidden'}">
                <span>TOTAL GERAL COM DESCONTO:</span>
                <span id="fin-discounted-value" class="fin-amount">${formatBRL(totals.discounted)}</span>
              </div>

              <div class="fin-inputs-grid">
                <div class="field fin-field">
                  <label for="sim-discount-percent">Simular Desconto (%)</label>
                  <input type="number" step="0.1" min="0" max="100" id="sim-discount-percent" value="${escapeHtml(simulatedDiscountPct)}" placeholder="Ex: 10" />
                  <div id="fin-sim-helper" class="fin-helper">Apenas simulação — não altera o valor final</div>
                </div>

                <label class="field fin-field fin-field-primary">
                  <span>TOTAL GERAL COM DESCONTO (R$)</span>
                  <input type="text" inputmode="numeric" data-currency="brl" data-currency-optional="true" name="discountedTotal" value="${formatBRLInput(draft.discountedTotal, { allowEmpty: true })}" placeholder="R$ 0,00 (opcional)" />
                  <div id="fin-discount-helper" class="fin-helper">Deixe em branco para manter o total calculado</div>
                </label>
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
    if (form && prevScrollTop > 0) {
      form.scrollTop = prevScrollTop;
    }

    if (options.focusSelector) {
      const targetFocus = modalRoot.querySelector(options.focusSelector);
      if (targetFocus) {
        targetFocus.focus({ preventScroll: true });
        targetFocus.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }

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
      if (fd.has('startTime')) draft.startTime = String(fd.get('startTime') || '');
      if (fd.has('endTime')) draft.endTime = String(fd.get('endTime') || '');
      if (fd.has('deliveryTerm')) draft.deliveryTerm = String(fd.get('deliveryTerm') || '');
      if (fd.has('paymentTerms')) draft.paymentTerms = String(fd.get('paymentTerms') || '');
      draft.laborPrice = parseBRLInput(fd.get('laborPrice'));
      const disc = parseBRLInput(fd.get('discountedTotal'));
      draft.discountedTotal = disc > 0 ? disc : null;
      draft.customerSignerName = String(fd.get('customerSignerName') || '');
      draft.customerSignerDocument = String(fd.get('customerSignerDocument') || '');
      draft.quoteValidityDays = Number(fd.get('quoteValidityDays')) || 15;
      draft.technicalDescription = String(fd.get('technicalDescription') || '');
    };

    const updateFinancialSummary = () => {
      const t = computeOrderTotals(draft);

      const doorNotice = modalRoot.querySelector('#fin-door-labor-notice');
      const doorNoticeVal = modalRoot.querySelector('#fin-door-labor-notice-val');
      const generalLaborField = modalRoot.querySelector('#fin-general-labor-field');
      if (doorNotice) doorNotice.classList.toggle('hidden', !t.hasDoorLabor);
      if (doorNoticeVal) doorNoticeVal.textContent = formatBRL(t.doorsLabor);
      if (generalLaborField) generalLaborField.classList.toggle('hidden', t.hasDoorLabor);

      const doorsPartsEl = modalRoot.querySelector('#fin-doors-parts');
      if (doorsPartsEl) doorsPartsEl.textContent = formatBRL(t.doorsParts);

      const genPartsRow = modalRoot.querySelector('#fin-general-parts-row');
      const genPartsEl = modalRoot.querySelector('#fin-general-parts');
      if (genPartsRow) genPartsRow.classList.toggle('hidden', !(t.generalParts > 0));
      if (genPartsEl) genPartsEl.textContent = formatBRL(t.generalParts);

      const partsSubEl = modalRoot.querySelector('#fin-parts-subtotal');
      if (partsSubEl) partsSubEl.textContent = formatBRL(t.partsTotal);

      const laborLabelEl = modalRoot.querySelector('#fin-labor-label');
      if (laborLabelEl) {
        laborLabelEl.textContent = isNewEquip
          ? t.hasDoorLabor
            ? 'Instalação Técnica (Equipamentos):'
            : 'Instalação Técnica:'
          : t.hasDoorLabor
            ? 'Mão de Obra Técnica (Equipamentos):'
            : 'Mão de Obra Técnica:';
      }

      const laborValEl = modalRoot.querySelector('#fin-labor-value');
      if (laborValEl) laborValEl.textContent = formatBRL(t.laborTotal);

      const rawTotalEl = modalRoot.querySelector('#fin-raw-total');
      if (rawTotalEl) rawTotalEl.textContent = formatBRL(t.rawTotal);

      const discRow = modalRoot.querySelector('#fin-discounted-row');
      const discValEl = modalRoot.querySelector('#fin-discounted-value');
      if (discRow) discRow.classList.toggle('hidden', !t.hasDiscount);
      if (discValEl) discValEl.textContent = formatBRL(t.discounted);

      // Update percentage simulation helper (purely visual, never alters saved total)
      const simHelper = modalRoot.querySelector('#fin-sim-helper');
      if (simHelper) {
        const rawPct = String(simulatedDiscountPct || '').trim().replace(',', '.');
        const pct = rawPct === '' ? NaN : Number(rawPct);
        simHelper.className = 'fin-helper';
        if (rawPct === '' || Number.isNaN(pct) || pct <= 0) {
          simHelper.textContent = 'Apenas simulação — não altera o valor final';
        } else if (pct > 100) {
          simHelper.classList.add('fin-helper-discount');
          simHelper.textContent = 'Informe um percentual entre 0% e 100%';
        } else {
          const discountAmt = (t.rawTotal * pct) / 100;
          const simulatedFinal = Math.max(0, t.rawTotal - discountAmt);
          const pctLabel = Number.isInteger(pct) ? String(pct) : pct.toFixed(1).replace('.', ',');
          simHelper.classList.add('fin-helper-sim');
          simHelper.textContent = `Simulação (${pctLabel}%): -${formatBRL(discountAmt)} → Ficaria ${formatBRL(simulatedFinal)}`;
        }
      }

      // Update authoritative discounted total helper
      const discHelper = modalRoot.querySelector('#fin-discount-helper');
      if (discHelper) {
        discHelper.className = 'fin-helper';
        if (t.hasDiscount) {
          const diff = t.rawTotal - t.discounted;
          if (diff >= 0) {
            const effectivePct = t.rawTotal > 0 ? ((diff / t.rawTotal) * 100).toFixed(1).replace('.', ',') : '0,0';
            discHelper.classList.add('fin-helper-discount');
            discHelper.textContent = `Desconto aplicado: ${formatBRL(diff)} (${effectivePct}%) — valor que prevalece`;
          } else {
            discHelper.classList.add('fin-helper-surcharge');
            discHelper.textContent = `Acréscimo: ${formatBRL(-diff)} — valor que prevalece`;
          }
        } else {
          discHelper.textContent = 'Deixe em branco para manter o total calculado (este campo prevalece)';
        }
      }
    };

    updateFinancialSummary();

    modalRoot.querySelector('#btn-doc-type-estimate')?.addEventListener('click', () => {
      syncTopFields();
      draft.status = 'ESTIMATE';
      draft.estimateType = 'MAINTENANCE';
      render();
    });

    modalRoot.querySelector('#btn-doc-type-new-equip')?.addEventListener('click', () => {
      syncTopFields();
      draft.status = 'ESTIMATE';
      draft.estimateType = 'NEW_EQUIPMENT';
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

    form.querySelectorAll('[data-door-type-select]').forEach((sel) => {
      sel.addEventListener('change', () => {
        syncTopFields();
        const dIdx = Number(sel.dataset.doorTypeSelect);
        const door = draft.doors[dIdx];
        const doorKey = door.id || String(dIdx);
        if (sel.value === '__OTHER__') {
          customTypeDoors.add(doorKey);
          if (EQUIPMENT_TYPES.includes(door.doorType)) {
            door.doorType = '';
          }
          render({ focusSelector: `[data-door-field="${dIdx}:doorType"]` });
        } else {
          customTypeDoors.delete(doorKey);
          door.doorType = sel.value;
          render();
        }
      });
    });

    form.addEventListener('input', (e) => {
      const target = e.target;
      if (target.id === 'sim-discount-percent') {
        simulatedDiscountPct = target.value;
        updateFinancialSummary();
        return;
      }
      if (target.dataset.currency === 'brl') {
        const allowEmpty = target.dataset.currencyOptional === 'true';
        const parsedVal = maskBRLInputElement(target, { allowEmpty });
        if (target.dataset.doorField) {
          const [idxStr, key] = target.dataset.doorField.split(':');
          draft.doors[Number(idxStr)][key] = parsedVal;
        } else if (target.dataset.doorPart) {
          const [dIdx, pIdx, key] = target.dataset.doorPart.split(':');
          draft.doors[Number(dIdx)].parts[Number(pIdx)][key] = parsedVal;
        } else {
          syncTopFields();
        }
        updateFinancialSummary();
        return;
      }
      if (target.name === 'id') {
        target.value = target.value.toUpperCase();
      }
      if (target.dataset.doorField) {
        const [idxStr, key] = target.dataset.doorField.split(':');
        const idx = Number(idxStr);
        draft.doors[idx][key] = key === 'laborPrice' ? parseBRLInput(target.value) : target.value;
      } else if (target.dataset.doorPart) {
        const [dIdx, pIdx, key] = target.dataset.doorPart.split(':');
        const p = draft.doors[Number(dIdx)].parts[Number(pIdx)];
        p[key] =
          key === 'description'
            ? target.value
            : key === 'unitPrice'
              ? parseBRLInput(target.value)
              : Number(target.value) || 0;
      } else {
        syncTopFields();
      }
      updateFinancialSummary();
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
      const newDoorIdx = draft.doors.length - 1;
      render({ focusSelector: `[data-door-field="${newDoorIdx}:locationName"]` });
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
        const newPartIdx = draft.doors[dIdx].parts.length - 1;
        render({ focusSelector: `[data-door-part="${dIdx}:${newPartIdx}:description"]` });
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

    modalRoot.querySelector('#btn-modal-print-pdf')?.addEventListener('click', () => {
      if (!onPrint) return;
      syncTopFields();
      const snapshot = JSON.parse(JSON.stringify(draft));
      snapshot.laborPrice = computeOrderTotals(snapshot).laborTotal;
      onPrint(snapshot);
    });

    modalRoot.querySelector('#btn-modal-whatsapp')?.addEventListener('click', () => {
      syncTopFields();
      const snapshot = JSON.parse(JSON.stringify(draft));
      snapshot.laborPrice = computeOrderTotals(snapshot).laborTotal;
      const url = buildWhatsAppUrl(snapshot);
      window.open(url, '_blank', 'noopener');
    });

    modalRoot.querySelector('#btn-modal-delete-order')?.addEventListener('click', async () => {
      if (!existingOrder || !onDelete) return;
      const deleted = await onDelete(existingOrder.id);
      if (deleted) closeAll();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncTopFields();
      draft.laborPrice = computeOrderTotals(draft).laborTotal;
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

export function openCustomerModal({ existingCustomer, onSave, onDelete }) {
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
        <h3>${existingCustomer ? `Cliente — ${escapeHtml(draft.name)}` : 'Novo Cliente'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-close-cust">✕ Fechar</button>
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
        ${
          existingCustomer && onDelete
            ? `<button type="button" class="btn btn-danger-light" id="btn-delete-cust" style="margin-right:auto;">🗑 Excluir Cliente</button>`
            : ''
        }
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
  modalRoot.querySelector('#btn-delete-cust')?.addEventListener('click', async () => {
    if (!existingCustomer || !onDelete) return;
    const deleted = await onDelete(existingCustomer.id);
    if (deleted) closeAll();
  });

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
