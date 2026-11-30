import {
  DEFAULT_PDF_SECTION4,
  STATUS_META,
  computeDoorPartsTotal,
  computeOrderTotals,
  escapeHtml,
  formatBRL,
  getFullAddress,
  isNewEquipmentEstimate
} from './utils.js';

export function printWorkOrderDocument(order, section4Config, { includePrices = true } = {}) {
  const printRoot = document.getElementById('print-sheet');
  if (!printRoot) return;

  const isEstimate = order.status === 'ESTIMATE';
  const isNewEquip = isNewEquipmentEstimate(order);
  const cfg = { ...DEFAULT_PDF_SECTION4, ...(section4Config || {}) };
  const totals = computeOrderTotals(order);
  const doors = order.doors || [];

  const docTypeTitle = !includePrices
    ? `LAUDO TÉCNICO Nº ${order.id}`
    : isNewEquip
      ? `PROPOSTA COMERCIAL Nº ${order.id}`
      : isEstimate
        ? `ORÇAMENTO Nº ${order.id}`
        : `O.S. Nº ${order.id}`;

  const statusSubtitle = !includePrices
    ? 'VISTORIA TÉCNICA'
    : isNewEquip
      ? 'ORÇAMENTO — EQUIPAMENTO NOVO'
      : isEstimate
        ? 'ORÇAMENTO — MANUTENÇÃO'
        : `STATUS: ${(STATUS_META[order.status]?.label || order.status).toUpperCase()}`;

  const doorsHtml = doors
    .map((door, idx) => {
      const parts = door.parts || [];
      const doorPartsTotal = computeDoorPartsTotal(door);
      const doorLabor = Number(door.laborPrice) || 0;
      const spec = [
        door.equipmentBrand,
        door.doorType,
        door.motorModel,
        door.dimensions ? `Vão: ${door.dimensions}` : ''
      ]
        .filter(Boolean)
        .join(' • ');

      const partsRows = parts
        .map(
          (p) => `
          <tr>
            <td style="padding:3px 6px;border-bottom:1px solid #E2E8F0;">${escapeHtml(p.description)}</td>
            <td style="padding:3px 6px;border-bottom:1px solid #E2E8F0;text-align:center;">${Number(p.quantity) || 1}</td>
            ${
              includePrices
                ? `<td style="padding:3px 6px;border-bottom:1px solid #E2E8F0;text-align:right;">${formatBRL(p.unitPrice)}</td>
                   <td style="padding:3px 6px;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;">${formatBRL((Number(p.quantity) || 1) * (Number(p.unitPrice) || 0))}</td>`
                : ''
            }
          </tr>`
        )
        .join('');

      return `
        <div class="pdf-door">
          <div style="font-weight:800;color:#0F2A4A;margin-bottom:3px;">
            Equipamento #${idx + 1} — ${escapeHtml(door.locationName || `Equipamento #${idx + 1}`)}
            <span style="font-weight:500;color:#475569;">(${escapeHtml(spec)})</span>
          </div>
          ${isNewEquip && door.glassAndFinish ? `<div><strong>Folhas / Vidro / Acabamento:</strong> ${escapeHtml(door.glassAndFinish)}</div>` : ''}
          ${!isNewEquip && door.diagnosis ? `<div><strong>Diagnóstico:</strong> ${escapeHtml(door.diagnosis)}</div>` : ''}
          ${
            door.technicalDescription
              ? `<div><strong>${isNewEquip ? 'Especificações / Detalhes da Instalação:' : 'Serviço:'}</strong> ${escapeHtml(door.technicalDescription)}</div>`
              : ''
          }
          ${
            parts.length > 0
              ? `<table style="width:100%;border-collapse:collapse;margin-top:5px;font-size:10px;">
                   <thead>
                     <tr style="background:#F1F5F9;">
                       <th style="padding:3px 6px;text-align:left;">${isNewEquip ? 'Item / Equipamento / Acessório' : 'Peça / Componente'}</th>
                       <th style="padding:3px 6px;text-align:center;">Qtd</th>
                       ${includePrices ? '<th style="padding:3px 6px;text-align:right;">Unit.</th><th style="padding:3px 6px;text-align:right;">Subtotal</th>' : ''}
                     </tr>
                   </thead>
                   <tbody>${partsRows}</tbody>
                 </table>`
              : ''
          }
          ${
            includePrices
              ? `<div style="margin-top:5px;text-align:right;font-size:10px;color:#0F2A4A;">
                   ${isNewEquip ? 'Itens/Acessórios' : 'Peças'}: <strong>${formatBRL(doorPartsTotal)}</strong> |
                   ${isNewEquip ? 'Instalação' : 'Mão de Obra'}: <strong>${formatBRL(doorLabor)}</strong> |
                   Subtotal Equipamento: <strong>${formatBRL(doorPartsTotal + doorLabor)}</strong>
                 </div>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  const generalParts = order.parts || [];
  const generalPartsHtml =
    generalParts.length > 0
      ? `<div class="pdf-section">
           <div class="pdf-section-title">${isNewEquip ? 'Itens / Acessórios Gerais' : 'Peças Gerais'}</div>
           <table style="width:100%;border-collapse:collapse;font-size:10px;">
             <thead>
               <tr style="background:#E2E8F0;">
                 <th style="padding:4px 6px;text-align:left;">Descrição</th>
                 <th style="padding:4px 6px;text-align:center;">Qtd</th>
                 ${includePrices ? '<th style="padding:4px 6px;text-align:right;">Unit.</th><th style="padding:4px 6px;text-align:right;">Total</th>' : ''}
               </tr>
             </thead>
             <tbody>
               ${generalParts
                 .map(
                   (p) => `<tr>
                     <td style="padding:4px 6px;border-bottom:1px solid #E2E8F0;">${escapeHtml(p.description)}</td>
                     <td style="padding:4px 6px;border-bottom:1px solid #E2E8F0;text-align:center;">${Number(p.quantity) || 1}</td>
                     ${
                       includePrices
                         ? `<td style="padding:4px 6px;border-bottom:1px solid #E2E8F0;text-align:right;">${formatBRL(p.unitPrice)}</td>
                            <td style="padding:4px 6px;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;">${formatBRL((Number(p.quantity) || 1) * (Number(p.unitPrice) || 0))}</td>`
                         : ''
                     }
                   </tr>`
                 )
                 .join('')}
             </tbody>
           </table>
         </div>`
      : '';

  const commercialTermsHtml =
    isNewEquip && (order.deliveryTerm || order.paymentTerms || order.quoteValidityDays)
      ? `<div style="margin-top:8px;padding-top:6px;border-top:1px dashed #CBD5E1;display:flex;flex-direction:column;gap:3px;font-size:10.5px;color:#0F2A4A;">
           ${order.deliveryTerm ? `<div><strong>Prazo de Entrega / Instalação:</strong> ${escapeHtml(order.deliveryTerm)}</div>` : ''}
           ${order.paymentTerms ? `<div><strong>Condições de Pagamento:</strong> ${escapeHtml(order.paymentTerms)}</div>` : ''}
           ${order.quoteValidityDays ? `<div><strong>Validade da Proposta:</strong> ${escapeHtml(order.quoteValidityDays)} dias corridos</div>` : ''}
         </div>`
      : '';

  const financialHtml = includePrices
    ? `<div class="pdf-section">
         <div class="pdf-section-title">${isNewEquip ? '3. INVESTIMENTO E CONDIÇÕES COMERCIAIS' : isEstimate ? '3. RESUMO FINANCEIRO DA PROPOSTA' : '3. RESUMO FINANCEIRO'}</div>
         <div class="pdf-grid">
           <div>${isNewEquip ? 'Equipamentos, Kit & Acessórios' : 'Total em Peças'}: <strong>${formatBRL(totals.partsTotal)}</strong></div>
           <div>${isNewEquip ? 'Instalação Técnica' : 'Mão de Obra / Serviços'}: <strong>${formatBRL(totals.laborTotal)}</strong></div>
           ${
             totals.hasDiscount
               ? `<div>Subtotal sem Desconto: <strong>${formatBRL(totals.rawTotal)}</strong></div>
                  <div style="font-size:12px;color:#0F2A4A;">TOTAL FINAL COM DESCONTO: <strong>${formatBRL(totals.effectiveTotal)}</strong></div>`
               : `<div style="grid-column:1 / -1;font-size:12px;color:#0F2A4A;margin-top:4px;">VALOR TOTAL: <strong>${formatBRL(totals.effectiveTotal)}</strong></div>`
           }
         </div>
         ${commercialTermsHtml}
       </div>`
    : '';

  const section4Title = isNewEquip
    ? cfg.newEquipmentTitle
    : isEstimate
      ? cfg.estimateTitle
      : cfg.osTitle;
  const section4Body = isNewEquip
    ? cfg.newEquipmentText
    : isEstimate
      ? cfg.estimateText
      : cfg.osText;
  const sigSrc = order.customerSignatureBase64
    ? `data:image/png;base64,${order.customerSignatureBase64}`
    : '';
  const signerTitle = order.customerSignerName || order.clientName || '—';
  const signerDoc = order.customerSignerDocument || 'Assinado digitalmente na tela';
  const nowStr = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'medium'
  }).format(new Date());

  printRoot.innerHTML = `
    <div class="pdf-header">
      <div class="pdf-brand">
        <h1>CLICK DOOR - PORTAS AUTOMÁTICAS</h1>
        <p>Rua Suíça, 657 - Parque das Nações - Santo André - SP</p>
        <p>WhatsApp: (11) 98765-4321 | E-mail: contato@clickdoor.com.br</p>
      </div>
      <div class="pdf-badge">
        <div style="font-size:12px;">${escapeHtml(docTypeTitle)}</div>
        <div style="font-size:9.5px;margin-top:2px;">${escapeHtml(statusSubtitle)}</div>
      </div>
    </div>

    <div class="pdf-section">
      <div class="pdf-section-title">${isNewEquip ? '1. DADOS DO CLIENTE & PROJETO' : isEstimate ? '1. DADOS DO CLIENTE & PROPOSTA' : '1. INFORMAÇÕES DO CLIENTE & ATENDIMENTO'}</div>
      <div class="pdf-grid">
        <div><strong>Cliente:</strong> ${escapeHtml(order.clientName || 'Não informado')}</div>
        <div><strong>${isNewEquip ? 'Consultor / Técnico:' : 'Técnico:'}</strong> ${escapeHtml(order.technicianName || 'Click Door')}</div>
        <div><strong>CNPJ / CPF:</strong> ${escapeHtml(order.clientDocument || 'Não informado')}</div>
        <div><strong>${isNewEquip ? 'Data da Proposta:' : 'Data / Horário:'}</strong> ${
          isNewEquip
            ? `${escapeHtml(order.serviceDate || '—')}${order.quoteValidityDays ? ` | Validade: ${escapeHtml(order.quoteValidityDays)} dias` : ''}`
            : `${escapeHtml(order.serviceDate || '—')} | ${escapeHtml(order.startTime || '--:--')} às ${escapeHtml(order.endTime || '--:--')}`
        }</div>
        <div><strong>Endereço:</strong> ${escapeHtml(getFullAddress(order) || 'Santo André - SP')}</div>
        <div><strong>Contato:</strong> ${escapeHtml(order.clientPhone || 'Não informado')}</div>
        ${
          order.reportedDefect
            ? `<div style="grid-column:1 / -1;margin-top:4px;color:${isNewEquip ? '#0F2A4A' : '#92400E'};">
                 <strong>${isNewEquip ? 'Escopo / Referência do Projeto:' : 'Defeito Relatado pelo Cliente:'}</strong> ${escapeHtml(order.reportedDefect)}
               </div>`
            : ''
        }
      </div>
    </div>

    <div class="pdf-section">
      <div class="pdf-section-title">
        ${
          isNewEquip
            ? '2. EQUIPAMENTOS NOVOS, ESPECIFICAÇÕES & ACESSÓRIOS'
            : isEstimate
              ? '2. EQUIPAMENTOS AVALIADOS, SERVIÇOS & PEÇAS'
              : '2. EQUIPAMENTOS ATENDIDOS, SERVIÇOS & PEÇAS'
        } (${doors.length} ${doors.length === 1 ? 'EQUIPAMENTO' : 'EQUIPAMENTOS'})
      </div>
      ${doorsHtml || '<div>Nenhum equipamento listado.</div>'}
      ${
        order.technicalDescription
          ? `<div style="margin-top:6px;"><strong>${isNewEquip ? 'Observações / Pré-requisitos de Obra:' : 'Observações Técnicas Gerais:'}</strong> ${escapeHtml(order.technicalDescription)}</div>`
          : ''
      }
    </div>

    ${generalPartsHtml}
    ${financialHtml}

    <div class="pdf-section">
      <div class="pdf-section-title">${escapeHtml(section4Title)}</div>
      <div style="white-space:pre-line;color:#334155;">${escapeHtml(section4Body)}</div>
    </div>

    <div class="pdf-section">
      <div class="pdf-section-title">${isNewEquip ? '5. DADOS DO RESPONSÁVEL PELA APROVAÇÃO' : '5. DADOS DE QUEM ACOMPANHOU / RECEBEU O SERVIÇO'}</div>
      <div style="font-size:10.5px;display:flex;flex-direction:column;gap:4px;">
        <div><strong>Nome do Responsável no Local:</strong> ${escapeHtml(order.customerSignerName || 'Não informado')}</div>
        <div><strong>Documento (RG / CPF / Cargo):</strong> ${escapeHtml(order.customerSignerDocument || 'Não informado')}</div>
      </div>
    </div>

    <div class="pdf-section">
      <div class="pdf-section-title">${isEstimate ? '6. ACEITE DA PROPOSTA (CLIENTE)' : '6. ASSINATURA DIGITAL DO CLIENTE'}</div>
      <div class="pdf-sig-box">
        ${
          sigSrc
            ? `<img src="${sigSrc}" alt="Assinatura do Cliente" />`
            : '<span style="color:#94A3B8;font-size:10px;">Aguardando assinatura do cliente</span>'
        }
      </div>
      <div style="font-weight:700;font-size:10px;">${isEstimate ? 'ACEITE (CLIENTE):' : 'CLIENTE:'} ${escapeHtml(signerTitle)}</div>
      <div style="font-size:9.5px;color:#475569;">Doc: ${escapeHtml(signerDoc)} | Assinatura registrada eletronicamente</div>
    </div>

    <div class="pdf-footer">
      Documento emitido digitalmente pelo Painel Desktop Click Door em ${escapeHtml(nowStr)} - Autenticidade garantida.
    </div>
  `;

  const previousTitle = document.title;
  const safeId = String(order.id || 'OS').replace(/[^a-zA-Z0-9_-]/g, '_');
  document.title = `${isNewEquip ? 'Proposta_Equipamento_Novo' : isEstimate ? 'Orcamento' : 'Ordem_Servico'}_${safeId}`;
  window.print();
  setTimeout(() => {
    document.title = previousTitle;
  }, 500);
}
