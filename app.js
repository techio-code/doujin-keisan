'use strict';

// ===== プリセットデータ =====
const PRESETS = {
  comiket_trip: {
    circleFee: 12000,
    transport: 15000,
    hotel: 10000,
  },
  comiket_day: {
    circleFee: 12000,
    transport: 5000,
    hotel: 0,
  },
  local: {
    circleFee: 3000,
    transport: 2000,
    hotel: 0,
  },
};

// ===== DOM参照ヘルパー =====
function getEl(id) {
  return document.getElementById(id);
}

// ===== 数値取得ヘルパー =====
function getNum(id) {
  const v = parseFloat(getEl(id).value);
  return isNaN(v) || v < 0 ? 0 : v;
}

// ===== 金額フォーマット =====
function fmt(n) {
  if (!isFinite(n)) return '—';
  return n.toLocaleString('ja-JP') + '円';
}

// ===== プリセット適用 =====
function applyPreset(key) {
  const p = PRESETS[key];
  if (!p) return;
  getEl('circleFee').value = p.circleFee;
  getEl('transport').value = p.transport;
  getEl('hotel').value     = p.hotel;
  calculate();
}

// ===== 計算メイン =====
function calculate() {
  const printQty      = getNum('printQty');
  const printCost     = getNum('printCost');
  const circleFee     = getNum('circleFee');
  const delivery      = getNum('delivery');
  const transport     = getNum('transport');
  const hotel         = getNum('hotel');
  const salePrice     = getNum('salePrice');
  const commissionPct = getNum('commission');

  // 1部あたり印刷単価
  const unitPrint = printQty > 0 ? printCost / printQty : 0;
  const unitPrintEl = getEl('unitPrint');
  unitPrintEl.textContent = printQty > 0
    ? `1部あたり ${Math.ceil(unitPrint).toLocaleString()} 円`
    : '';

  // 総コスト
  const totalCost = printCost + circleFee + delivery + transport + hotel;
  getEl('totalCost').textContent = fmt(totalCost);

  // 手数料率と1部あたりの実売上
  const commissionRate = commissionPct / 100;
  const netPrice = salePrice * (1 - commissionRate);

  // 損益分岐点（BEP）
  let bep = 0;
  if (netPrice > 0 && totalCost > 0) {
    bep = Math.ceil(totalCost / netPrice);
  }

  // BEP表示
  const bepEl = getEl('bepValue');
  if (netPrice <= 0 || totalCost <= 0) {
    bepEl.textContent = '—';
  } else {
    bepEl.textContent = bep + '部';
  }

  // BEP / 印刷部数 の割合
  const bepRatio = (printQty > 0 && bep > 0) ? bep / printQty : null;
  const bepRatioEl = getEl('bepRatio');
  bepRatioEl.textContent = bepRatio !== null
    ? `印刷部数の ${Math.round(bepRatio * 100)}%`
    : '';

  // 推奨販売価格（1部あたり総コストの2倍、100円単位切り上げ）
  const unitTotal = printQty > 0 ? totalCost / printQty : 0;
  const recPrice  = unitTotal > 0 ? Math.ceil(unitTotal * 2 / 100) * 100 : 0;
  getEl('recPrice').textContent = recPrice > 0 ? fmt(recPrice) : '—';

  // ===== シミュレーションテーブル =====
  renderTable(printQty, totalCost, salePrice, commissionRate, bep, netPrice);

  // ===== アドバイス =====
  renderAdvice(bepRatio, unitPrint, printQty, bep, netPrice, salePrice, totalCost);

  // 結果セクションの表示切り替え
  const hasInput = (printQty > 0 || totalCost > 0 || salePrice > 0);
  getEl('resultSection').classList.toggle('hidden', !hasInput);
  getEl('placeholder').classList.toggle('hidden', hasInput);
}

// ===== シミュレーションテーブル描画 =====
function renderTable(printQty, totalCost, salePrice, commRate, bep, netPrice) {
  const tbody = getEl('simTbody');
  tbody.innerHTML = '';

  // 表示する部数パターンを組み立てる
  const rows = [];
  rows.push({ qty: 10,  label: '10部' });
  rows.push({ qty: 20,  label: '20部' });
  rows.push({ qty: 30,  label: '30部' });

  if (bep > 0 && netPrice > 0) {
    rows.push({ qty: bep, label: `損益分岐点（${bep}部）`, isBep: true });
  }

  if (printQty > 0) {
    const p50  = Math.round(printQty * 0.5);
    const p80  = Math.round(printQty * 0.8);
    const p100 = printQty;
    if (p50  > 0) rows.push({ qty: p50,  label: `印刷部数の50%（${p50}部）` });
    if (p80  > 0) rows.push({ qty: p80,  label: `印刷部数の80%（${p80}部）` });
    if (p100 > 0) rows.push({ qty: p100, label: `印刷部数の100%（${p100}部）` });
  }

  // 重複除去 & qty昇順ソート
  const seen = new Set();
  const unique = rows.filter(r => {
    if (seen.has(r.qty)) return false;
    seen.add(r.qty);
    return true;
  }).sort((a, b) => a.qty - b.qty);

  unique.forEach(row => {
    const revenue    = row.qty * salePrice;
    const netRevenue = row.qty * netPrice;
    const profit     = netRevenue - totalCost;

    const tr = document.createElement('tr');
    if (row.isBep) tr.classList.add('row-bep');

    let profitHtml;
    if (Math.abs(profit) < 1) {
      profitHtml = `<span class="zero">±0円</span>`;
    } else if (profit > 0) {
      profitHtml = `<span class="profit">+${Math.round(profit).toLocaleString()}円</span>`;
    } else {
      profitHtml = `<span class="loss">${Math.round(profit).toLocaleString()}円</span>`;
    }

    tr.innerHTML = `
      <td>${row.label}</td>
      <td>${revenue.toLocaleString()}円</td>
      <td>${Math.round(netRevenue).toLocaleString()}円</td>
      <td>${profitHtml}</td>
    `;
    tbody.appendChild(tr);
  });
}

// ===== アドバイス描画 =====
function renderAdvice(bepRatio, unitPrint, printQty, bep, netPrice, salePrice, totalCost) {
  const list = getEl('adviceList');
  list.innerHTML = '';

  const addAdvice = (type, text) => {
    const li = document.createElement('li');
    const badgeClass = type === 'warn' ? 'badge-warn' : type === 'ok' ? 'badge-ok' : 'badge-info';
    const icon = type === 'warn' ? '!' : type === 'ok' ? '✓' : 'i';
    li.innerHTML = `<span class="badge ${badgeClass}">${icon}</span><span>${text}</span>`;
    list.appendChild(li);
  };

  // 入力不足の場合はガイダンスのみ
  if (netPrice <= 0 || totalCost <= 0) {
    addAdvice('info', '印刷費・販売価格を入力すると、ここにアドバイスが表示されます。');
    return;
  }

  // 損益分岐点が印刷部数を超えている（全部売っても赤字）
  if (printQty > 0 && bep > printQty) {
    addAdvice('warn', `損益分岐点（${bep}部）が印刷部数（${printQty}部）を超えています。全部売っても赤字になります。販売価格を上げるか、コストを見直してください。`);
  }
  // 損益分岐点が印刷部数の80%以上（ギリギリ設定）
  else if (bepRatio !== null && bepRatio >= 0.8) {
    addAdvice('warn', `損益分岐点が印刷部数の ${Math.round(bepRatio * 100)}% と高めです。少し価格を上げるか、印刷部数を減らすと安全です。`);
  }
  // 損益分岐点が印刷部数の30%以下（余裕あり）
  else if (bepRatio !== null && bepRatio <= 0.3) {
    addAdvice('ok', `損益分岐点が印刷部数の ${Math.round(bepRatio * 100)}% と余裕のある設定です！在庫リスクが少なく安心して参加できます。`);
  }
  // 中間（30〜80%）
  else if (bepRatio !== null) {
    addAdvice('info', `損益分岐点は印刷部数の ${Math.round(bepRatio * 100)}% です。半分以上売れれば黒字になる設定です。`);
  }

  // 印刷単価が高い（1部1,000円以上）
  if (unitPrint >= 1000) {
    addAdvice('warn', `印刷1部あたりの単価が ${Math.ceil(unitPrint).toLocaleString()} 円と高めです。印刷所を変えるか部数を増やすと単価が下がります。`);
  }

  // 委託手数料が30%以上
  const commRate = salePrice > 0 ? 1 - (netPrice / salePrice) : 0;
  if (commRate >= 0.3) {
    addAdvice('info', `委託手数料が ${Math.round(commRate * 100)}% かかっています。直接販売と委託を組み合わせると収益が上がりやすいです。`);
  }

  // 販売価格が原価に対して低い
  if (printQty > 0 && salePrice > 0) {
    const unitTotal = totalCost / printQty;
    if (salePrice < unitTotal * 1.5) {
      addAdvice('warn', `1部あたりの総コスト（${Math.ceil(unitTotal).toLocaleString()}円）に対して販売価格が低めです。原価の1.5〜2倍を目安に設定するのがおすすめです。`);
    }
  }
}

// ===== 初期化 =====
function init() {
  // プリセットボタン
  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
  });

  // 入力フィールドのリアルタイム計算
  const inputIds = [
    'printQty', 'printCost',
    'circleFee', 'delivery',
    'transport', 'hotel',
    'salePrice', 'commission',
  ];
  inputIds.forEach(id => {
    const el = getEl(id);
    if (el) {
      el.addEventListener('input', calculate);
    }
  });

  // 初回計算
  calculate();
}

document.addEventListener('DOMContentLoaded', init);
