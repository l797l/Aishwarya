// يكتب الأسماء والمصطلحات الإنكليزية بحروف عربية حتى يلفظها الصوت العربي صح (للنطق فقط، مو للعرض)
const WORDS = {
  ali: 'علي', ahmed: 'أحمد', ahmad: 'أحمد', mohammed: 'محمد', muhammad: 'محمد', mohammad: 'محمد', mohamed: 'محمد', hassan: 'حسن', hasan: 'حسن',
  hussein: 'حسين', hussain: 'حسين', hosein: 'حسين', zainab: 'زينب', zaynab: 'زينب', zeinab: 'زينب', sara: 'سارة', sarah: 'سارة', noor: 'نور', nour: 'نور',
  fatima: 'فاطمة', fatma: 'فاطمة', omar: 'عمر', umar: 'عمر', layla: 'ليلى', laila: 'ليلى', mustafa: 'مصطفى', mostafa: 'مصطفى', abbas: 'عباس',
  ibrahim: 'إبراهيم', yusuf: 'يوسف', youssef: 'يوسف', yousif: 'يوسف', karar: 'كرار', karrar: 'كرار', zahraa: 'زهراء', zahra: 'زهراء', hiba: 'هبة',
  mariam: 'مريم', maryam: 'مريم', ayat: 'آيات', haider: 'حيدر', hayder: 'حيدر', hider: 'حيدر', mahdi: 'مهدي', jaafar: 'جعفر', jafar: 'جعفر',
  saif: 'سيف', sajjad: 'سجاد', sajad: 'سجاد', tamara: 'تمارا', rana: 'رنا', dina: 'دينا', reem: 'ريم', sama: 'سما', aya: 'آية', yasmin: 'ياسمين',
  basic: 'بيسك', plus: 'بلس', premium: 'بريميوم', unlimited: 'أنلميتد', ashura: 'أشورا', telecom: 'تيليكوم', gb: 'جيجابايت', mb: 'ميجابايت',
  mbps: 'ميجابت بالثانية', sms: 'رسائل', iqd: 'دينار', wifi: 'واي فاي', id: 'آي دي', ok: 'أوكي',
}
const DIGRAPHS = { sh: 'ش', kh: 'خ', gh: 'غ', th: 'ث', ch: 'تش', ph: 'ف', oo: 'و', ee: 'ي', aa: 'ا', ou: 'و', ai: 'اي', ei: 'اي' }
const LETTERS = { b: 'ب', c: 'ك', d: 'د', f: 'ف', g: 'غ', h: 'ه', j: 'ج', k: 'ك', l: 'ل', m: 'م', n: 'ن', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', v: 'ف', w: 'و', x: 'كس', y: 'ي', z: 'ز' }
const VOWELS = { a: 'ا', e: 'ي', i: 'ي', o: 'و', u: 'و' }

function spell(word) {
  let out = ''
  for (let i = 0; i < word.length; i++) {
    const pair = DIGRAPHS[word.slice(i, i + 2)]
    if (pair) { out += pair; i++; continue }
    const ch = word[i]
    if (VOWELS[ch]) {
      if (i === 0) out += ch === 'a' ? 'أ' : ch === 'o' ? 'أو' : 'إ'
      else if (i === word.length - 1 && ch === 'a') out += 'ا'
      else if (ch !== 'e' || i < word.length - 1) out += VOWELS[ch]
    } else out += LETTERS[ch] ?? ''
  }
  return out
}

export const arabize = (text) => text.replace(/[A-Za-z]+/g, (w) => WORDS[w.toLowerCase()] ?? spell(w.toLowerCase()))
