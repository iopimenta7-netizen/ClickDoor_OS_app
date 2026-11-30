export const STATUS_META = {
  ESTIMATE: { label: 'Orçamento', pillClass: 'pill-estimate' },
  PENDING: { label: 'Pendente', pillClass: 'pill-pending' },
  IN_PROGRESS: { label: 'Em Andamento', pillClass: 'pill-progress' },
  COMPLETED: { label: 'Concluída', pillClass: 'pill-completed' },
  CANCELLED: { label: 'Cancelada', pillClass: 'pill-cancelled' }
};

export const EQUIPMENT_TYPES = [
  'Deslizante Automática 1 Folha',
  'Deslizante Automática 2 Folhas',
  'Retrátil Automática',
  'Pivotante Automática 2 Folhas',
  'Pivotante Automática 1 Folha',
  'Cancela Automática',
  'Controle de Acesso'
];

export function isNewEquipmentEstimate(order) {
  return order?.status === 'ESTIMATE' && order?.estimateType === 'NEW_EQUIPMENT';
}

export const DEFAULT_PDF_SECTION4 = {
  osTitle: '4. OBSERVAÇÕES & TERMO DE GARANTIA',
  osText: 'Garantia legal de 90 dias nas peças e serviços executados.',
  estimateTitle: '4. CONDIÇÕES GERAIS DA PROPOSTA TÉCNICA',
  estimateText:
    'Proposta válida por 15 dias corridos. Sujeito à aprovação prévia para agendamento dos serviços. Garantia legal de 90 dias nas peças e serviços executados.',
  newEquipmentTitle: '4. CONDIÇÕES GERAIS E GARANTIA — EQUIPAMENTO NOVO',
  newEquipmentText:
    'Proposta válida pelo prazo informado. Garantia de 12 meses contra defeitos de fabricação no automatizador e 90 dias na instalação técnica, excluindo danos por mau uso, quedas de energia ou intervenção de terceiros. Ponto elétrico 110/220V próximo ao vão e acabamento de alvenaria por conta do cliente.'
};

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatBRL(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(num);
}

export function formatBRLInput(value, { allowEmpty = false } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return allowEmpty ? '' : formatBRL(0);
  }
  return formatBRL(num);
}

export function parseBRLInput(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return 0;
  return Number(digits) / 100;
}

export function maskBRLInputElement(el, { allowEmpty = false } = {}) {
  if (!el) return 0;
  const digits = String(el.value ?? '').replace(/\D/g, '');
  if (!digits || (allowEmpty && Number(digits) === 0)) {
    el.value = allowEmpty ? '' : formatBRL(0);
    return 0;
  }
  const val = Number(digits) / 100;
  el.value = formatBRL(val);
  try {
    const len = el.value.length;
    el.setSelectionRange(len, len);
  } catch {
    // ignore selection errors on unsupported input types
  }
  return val;
}

export function capitalizeWordsPreserve(str) {
  return String(str ?? '').replace(
    /(^|[\s(\-\/])([a-zà-öø-ÿ])/g,
    (_, prefix, ch) => prefix + ch.toUpperCase()
  );
}

export function capitalizeSentencesPreserve(str) {
  return String(str ?? '').replace(
    /(^|[.!?\n]\s*)([a-zà-öø-ÿ])/g,
    (_, prefix, ch) => prefix + ch.toUpperCase()
  );
}

export function applyAutoCapitalize(el) {
  if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return;
  if (el.dataset?.noCap === 'true' || el.dataset?.currency) return;
  if (el.closest('#fb-cfg-form')) return;

  if (el.tagName === 'INPUT') {
    const type = String(el.type || 'text').toLowerCase();
    if (
      ['email', 'password', 'number', 'date', 'time', 'url', 'hidden', 'checkbox', 'radio', 'file'].includes(
        type
      )
    ) {
      return;
    }
  }

  const prev = el.value;
  if (!prev) return;

  let next;
  if (
    el.name === 'id' ||
    el.name === 'clientState' ||
    el.name === 'state' ||
    el.dataset?.uppercase === 'true'
  ) {
    next = prev.toUpperCase();
  } else if (el.tagName === 'TEXTAREA') {
    next = capitalizeSentencesPreserve(prev);
  } else {
    next = capitalizeWordsPreserve(prev);
  }

  if (next !== prev) {
    let start = null;
    let end = null;
    try {
      start = el.selectionStart;
      end = el.selectionEnd;
    } catch {
      // ignore
    }
    el.value = next;
    if (start !== null && end !== null) {
      try {
        el.setSelectionRange(start, end);
      } catch {
        // ignore
      }
    }
  }
}

export function formatTimestamp(ts) {
  if (!ts) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(new Date(Number(ts)));
  } catch {
    return '—';
  }
}

export function todayBrDate() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function nowBrTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function getFullAddress(obj) {
  const address = (obj.clientAddress ?? obj.address ?? '').trim();
  const city = (obj.clientCity ?? obj.city ?? '').trim();
  const state = (obj.clientState ?? obj.state ?? '').trim();
  const parts = [];
  if (address) parts.push(address);
  const cityState = [city, state].filter(Boolean).join(' - ');
  if (cityState) parts.push(cityState);
  return parts.join(', ');
}

export function computeDoorPartsTotal(door) {
  return (door.parts || []).reduce(
    (sum, p) => sum + (Number(p.quantity) || 0) * (Number(p.unitPrice) || 0),
    0
  );
}

export function computeOrderTotals(order) {
  const doors = order.doors || [];
  const doorsParts = doors.reduce((sum, d) => sum + computeDoorPartsTotal(d), 0);
  const generalParts = (order.parts || []).reduce(
    (sum, p) => sum + (Number(p.quantity) || 0) * (Number(p.unitPrice) || 0),
    0
  );
  const partsTotal = doorsParts + generalParts;
  const doorsLabor = doors.reduce((sum, d) => sum + (Number(d.laborPrice) || 0), 0);
  const hasDoorLabor = doors.some((d) => (Number(d.laborPrice) || 0) > 0);
  const laborTotal = hasDoorLabor ? doorsLabor : Number(order.laborPrice) || 0;
  const rawTotal = partsTotal + laborTotal;
  const discounted = Number(order.discountedTotal) || 0;
  const hasDiscount = discounted > 0;
  const effectiveTotal = hasDiscount ? discounted : rawTotal;
  return {
    doorsParts,
    generalParts,
    partsTotal,
    doorsLabor,
    hasDoorLabor,
    laborTotal,
    rawTotal,
    hasDiscount,
    discounted,
    effectiveTotal
  };
}

export function generateNextOrderId(orders) {
  const year = String(new Date().getFullYear()).slice(-2);
  let maxSeq = orders.length;
  for (const o of orders) {
    const m = String(o.id || '').match(/CD-\d{2}-(\d+)/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `CD-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
}

export function generateInviteCodeString(role) {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const prefix = role === 'SECRETARY' ? 'ADM-' : 'TEC-';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return prefix + suffix;
}

export function buildWhatsAppUrl(order) {
  const isEstimate = order.status === 'ESTIMATE';
  const isNewEquip = isNewEquipmentEstimate(order);
  const totals = computeOrderTotals(order);
  const cleanPhone = String(order.clientPhone || '').replace(/\D/g, '');
  const phoneWithCountry =
    cleanPhone.length >= 10 && !cleanPhone.startsWith('55') ? `55${cleanPhone}` : cleanPhone;

  const docHeader = isNewEquip
    ? `✨ *ORÇAMENTO — EQUIPAMENTO NOVO Nº ${order.id}*`
    : isEstimate
      ? `📄 *ORÇAMENTO — MANUTENÇÃO Nº ${order.id}*`
      : `📋 *ORDEM DE SERVIÇO Nº ${order.id}*`;

  const lines = [
    `*CLICK DOOR - PORTAS AUTOMÁTICAS*`,
    docHeader,
    ``,
    `*Cliente:* ${order.clientName || 'Não informado'}`,
    `*Data:* ${order.serviceDate || todayBrDate()}`,
    `*Responsável Técnico:* ${order.technicianName || 'Click Door'}`,
    `*Status:* ${isNewEquip ? 'Orçamento (Equipamento Novo)' : isEstimate ? 'Orçamento (Manutenção)' : STATUS_META[order.status]?.label || order.status}`,
    ``
  ];

  const doors = order.doors || [];
  if (doors.length > 0) {
    lines.push(`*Equipamentos (${doors.length}):*`);
    doors.forEach((d, idx) => {
      lines.push(`• Equipamento #${idx + 1}: ${d.locationName || d.doorType || 'Porta Automática'}`);
      if (d.doorType) lines.push(`  Tipo: ${d.doorType}`);
      if (isNewEquip && d.glassAndFinish) lines.push(`  Vidro / Acabamento: ${d.glassAndFinish}`);
      if (!isNewEquip && d.diagnosis) lines.push(`  Diagnóstico: ${d.diagnosis}`);
      if (d.technicalDescription) {
        lines.push(`  ${isNewEquip ? 'Especificações' : 'Serviço'}: ${d.technicalDescription}`);
      }
    });
    lines.push('');
  }

  if (totals.hasDiscount) {
    lines.push(`*Subtotal:* ${formatBRL(totals.rawTotal)}`);
    lines.push(`*Valor Final com Desconto:* ${formatBRL(totals.effectiveTotal)}`);
  } else {
    lines.push(`*Valor Total:* ${formatBRL(totals.effectiveTotal)}`);
  }

  if (isNewEquip && order.deliveryTerm) {
    lines.push(`*Prazo de Entrega/Instalação:* ${order.deliveryTerm}`);
  }
  if (isNewEquip && order.paymentTerms) {
    lines.push(`*Condições de Pagamento:* ${order.paymentTerms}`);
  }
  if (isEstimate && order.quoteValidityDays) {
    lines.push(`_Validade da proposta: ${order.quoteValidityDays} dias._`);
  }

  const text = encodeURIComponent(lines.join('\n'));
  return phoneWithCountry
    ? `https://wa.me/${phoneWithCountry}?text=${text}`
    : `https://wa.me/?text=${text}`;
}

export function exportOrdersToCsv(orders) {
  const headers = [
    'Numero',
    'Status',
    'Cliente',
    'Documento',
    'Telefone',
    'Tecnico',
    'Data',
    'Portas',
    'Assinada',
    'Valor Total'
  ];
  const rows = orders.map((o) => {
    const t = computeOrderTotals(o);
    return [
      o.id,
      STATUS_META[o.status]?.label || o.status,
      o.clientName || '',
      o.clientDocument || '',
      o.clientPhone || '',
      o.technicianName || '',
      o.serviceDate || '',
      (o.doors || []).length,
      o.customerSignatureBase64 ? 'Sim' : 'Não',
      t.effectiveTotal.toFixed(2).replace('.', ',')
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(';');
  });

  const csv = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ClickDoor_OS_${todayBrDate().replace(/\//g, '-')}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
