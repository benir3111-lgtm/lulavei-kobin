// מבנה המערכת. הפורמט המלא: library/blueprint-format.md
// תאריכי הדוגמה מדלגים על שבת
const noShabbat = n => { const d = new Date(); d.setDate(d.getDate() + n); if (d.getDay() === 6) n += n < 0 ? -1 : 1; return n === 0 ? 'today' : (n > 0 ? '+' : '') + n + 'd'; };
window.BLUEPRINT = {
  id: 'lulavei-kobin',
  name: 'מערכת הזמנות של לולבי קובין',
  slogan: 'הלולב שגדולי הדור מברכים עליו',
  purpose: 'הלולב שגדולי הדור מברכים עליו. כל הזמנות העונה במקום אחד: מי הזמין, כמה לולבים נשארו מכל רמה, מה יוצא היום ומי עוד חייב.',
  owner: 'משפחת קובין',
  style: 'clean-pro',
  styleOptions: ['clean-pro', 'bold-dark', 'soft-air'],
  brand: { accent: '#176634', logo: '' },
  styleAccents: { 'bold-dark': '#EDCE46', 'soft-air': '#9B2111' },
  cover: '',
  roles: [
    { id: 'owner', label: 'בעלי העסק', can: 'רואים ועורכים הכל, כולל מחירים, תשלומים וגביה' },
    { id: 'member', label: 'עובד', can: 'מקבל משאיות, מצלם, רושם משטחים, אורז ושולח. בלי מחירים וגביה' },
    { id: 'dealer', label: 'סוחר', can: 'כותב מייל וטלפון, מזמין ורואה רק את ההזמנות שלו. בלי מחירים' }
  ],
  tables: [
    { id: 'orders', label: 'הזמנות', item: 'הזמנה', gender: 'f', icon: 'list',
      title: 'number', subtitle: 'customer', status: 'status', date: 'ship', money: 'total', board: true,
      fields: [
        { id: 'number', label: 'מספר הזמנה', type: 'text', required: true },
        { id: 'customer', label: 'לקוח', type: 'relation', table: 'customers', required: true },
        { id: 'status', label: 'שלב', type: 'status', options: [
          { v: 'חדשה', color: 'red' }, { v: 'אושרה', color: 'yellow' }, { v: 'באריזה', color: 'orange' },
          { v: 'מוכנה', color: 'teal' }, { v: 'נשלחה', color: 'blue' }, { v: 'נמסרה', color: 'green', done: true },
          { v: 'בוטלה', color: 'gray', done: true } ] },
        { id: 'lines', label: 'כמות מכל רמה', type: 'lines' },
        { id: 'ship', label: 'תאריך יציאה', type: 'date' },
        { id: 'delivery', label: 'איך מגיע', type: 'select', options: ['איסוף עצמי', 'הובלה בארץ', 'משלוח לחו״ל'] },
        { id: 'shipBy', label: 'יצא עם', type: 'select', options: ['אונייה', 'מטוס', 'הובלה בארץ', 'איסוף עצמי'], auto: true },
        { id: 'tracking', label: 'מוביל ומספר מעקב', type: 'text' },
        { id: 'total', label: 'סכום ההזמנה', type: 'money' },
        { id: 'balance', label: 'נשאר לתשלום', type: 'money' },
        { id: 'packNote', label: 'הערה לאריזה', type: 'longtext' },
        { id: 'notes', label: 'הערה פנימית', type: 'longtext' }
      ] },
    { id: 'customers', label: 'לקוחות', item: 'לקוח', icon: 'users',
      title: 'name', subtitle: 'city', status: 'kind',
      fields: [
        { id: 'name', label: 'שם', type: 'text', required: true },
        { id: 'kind', label: 'סוג לקוח', type: 'select', options: ['סוחר או חנות', 'ישיבה או ארגון', 'חו״ל'] },
        { id: 'contact', label: 'איש קשר', type: 'text' },
        { id: 'phone', label: 'טלפון', type: 'phone', required: true },
        { id: 'email', label: 'מייל', type: 'email' },
        { id: 'city', label: 'עיר ומדינה', type: 'text' },
        { id: 'address', label: 'כתובת למשלוח', type: 'text' },
        { id: 'currency', label: 'מטבע', type: 'select', options: ['שקל', 'דולר', 'אירו', 'ליש״ט'] },
        { id: 'lang', label: 'שפת ההודעות', type: 'select', options: ['עברית', 'אנגלית'] },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ] },
    { id: 'grades', label: 'רמות ומלאי', item: 'רמה', gender: 'f', icon: 'box', real: true,
      title: 'name', subtitle: 'note',
      fields: [
        { id: 'name', label: 'שם הרמה', type: 'text', required: true },
        { id: 'num', label: 'מספר להזמנה', type: 'number' },
        { id: 'pack', label: 'לולבים בקרטון', type: 'number' },
        { id: 'price', label: 'מחיר בסיס ללולב', type: 'money' },
        { id: 'low', label: 'להתריע כשנשארו פחות מ', type: 'number' },
        { id: 'note', label: 'תיאור', type: 'text' }
      ] },
    { id: 'loads', addLabel: 'נהג שלנו מביא סחורה', label: 'קבלת סחורה', item: 'משאית', many: 'משאיות', gender: 'f', icon: 'truck',
      title: 'number', subtitle: 'supplier', status: 'status', date: 'date',
      fields: [
        { id: 'number', label: 'מספר', type: 'text', auto: true },
        { id: 'supplier', label: 'ספק', type: 'relation', table: 'suppliers', required: true },
        { id: 'status', label: 'שלב', type: 'status', options: [{ v: 'הגיעה', color: 'red' }, { v: 'במיון', color: 'orange' }, { v: 'המיון הסתיים', color: 'green', done: true }] },
        { id: 'date', label: 'תאריך', type: 'date' },
        { id: 'driver', label: 'מי הנהג', type: 'text' },
        { id: 'place', label: 'איפה ממיינים', type: 'select', options: ['רחוב', 'טירת צבי', 'קרית ספר'] },
        { id: 'docNo', label: 'מספר תעודה', type: 'text' },
        { id: 'net', label: 'כמה לולבים התקבלו', type: 'number', auto: true },
        { id: 'out', label: 'כמה יצאו מהמיון', type: 'number', auto: true },
        { id: 'note', label: 'הערות', type: 'longtext' }
      ] },
    { id: 'pallets', label: 'משטחים', item: 'משטח', icon: 'box',
      title: 'code', subtitle: 'summary', date: 'date',
      fields: [
        { id: 'code', label: 'קוד המשטח', type: 'text', required: true },
        { id: 'load', label: 'מאיזו משאית', type: 'relation', table: 'loads' },
        { id: 'summary', label: 'מה יש בו', type: 'text', auto: true },
        { id: 'qty', label: 'כמה לולבים', type: 'number', auto: true },
        { id: 'date', label: 'תאריך', type: 'date' },
        { id: 'note', label: 'הערות', type: 'longtext' }
      ] },
    { id: 'suppliers', label: 'ספקים', item: 'ספק', icon: 'users',
      title: 'name', subtitle: 'phone',
      fields: [
        { id: 'name', label: 'שם', type: 'text', required: true },
        { id: 'phone', label: 'טלפון', type: 'phone' },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ] },
    { id: 'intake', label: 'תיקוני מלאי', item: 'תיקון מלאי', icon: 'box',
      title: 'grade', subtitle: 'source', date: 'date', status: 'kind',
      fields: [
        { id: 'grade', label: 'רמה', type: 'relation', table: 'grades', required: true },
        { id: 'kind', label: 'סוג', type: 'status', options: [{ v: 'כניסה', color: 'green', done: true }, { v: 'פחת או תיקון', color: 'orange', done: true }] },
        { id: 'qty', label: 'כמה לולבים', type: 'number', required: true },
        { id: 'date', label: 'תאריך', type: 'date' },
        { id: 'source', label: 'מאיפה הגיע', type: 'text' }
      ] },
    { id: 'payments', label: 'תשלומים', item: 'תשלום', gender: 'm', icon: 'wallet',
      title: 'customer', subtitle: 'method', date: 'date', money: 'amount',
      fields: [
        { id: 'customer', label: 'לקוח', type: 'relation', table: 'customers', required: true },
        { id: 'order', label: 'הזמנה', type: 'relation', table: 'orders' },
        { id: 'amount', label: 'סכום, במטבע של הלקוח', type: 'money', required: true, nosign: true },
        { id: 'currency', label: 'מטבע', type: 'text', auto: true },
        { id: 'date', label: 'תאריך', type: 'date' },
        { id: 'method', label: 'איך שולם', type: 'select', options: ['מזומן', 'העברה', 'צ׳ק', 'ביט', 'אשראי'] },
        { id: 'original', label: 'אם שולם במטבע אחר: כמה ואיזה', type: 'text' },
        { id: 'photo', label: 'צילום אסמכתא', type: 'photo' }
      ] },
    // נראה במסך "חזרות והתייבשות" (returns.js)
    { id: 'returns', label: 'חזרות', item: 'חזרה', gender: 'f', icon: 'box', hidden: true,
      title: 'kind', subtitle: 'prod', date: 'date',
      fields: [
        { id: 'kind', label: 'מאיפה חזר', type: 'text' },
        { id: 'qty', label: 'כמה לולבים', type: 'number' },
        { id: 'prod', label: 'סוג', type: 'text' },
        { id: 'supplier', label: 'ספק', type: 'relation', table: 'suppliers' },
        { id: 'load', label: 'מאיזו משאית', type: 'relation', table: 'loads' },
        { id: 'customer', label: 'לקוח', type: 'relation', table: 'customers' },
        { id: 'order', label: 'הזמנה', type: 'relation', table: 'orders' },
        { id: 'reason', label: 'מה הבעיה', type: 'text' },
        { id: 'date', label: 'תאריך', type: 'date' }
      ] },
    // נראה במסך "הערות" (notes.js)
    { id: 'notes', label: 'הערות', item: 'הערה', gender: 'f', icon: 'chat', hidden: true,
      title: 'text', subtitle: 'name',
      fields: [
        { id: 'text', label: 'הערה', type: 'longtext', required: true },
        { id: 'name', label: 'מי כתב', type: 'text' }
      ] },
    // נראה במסך "חלקות וצפי קטיף" (plots.js), ולכן לא מופיע שוב ברשימה של "עוד"
    { id: 'harvest', label: 'קטיף לפי חלקה', item: 'שנת קטיף', gender: 'f', icon: 'chart', hidden: true,
      title: 'plot', subtitle: 'year',
      fields: [
        { id: 'plot', label: 'מגדל וחלקה', type: 'text', required: true },
        { id: 'year', label: 'שנה, למשל 2025', type: 'text', required: true },
        { id: 'r1', label: 'סבב קטיף 1, כמה לולבים', type: 'number' },
        { id: 'r2', label: 'סבב קטיף 2, כמה לולבים', type: 'number' },
        { id: 'r3', label: 'סבב קטיף 3, כמה לולבים', type: 'number' },
        { id: 'r4', label: 'סבב קטיף 4, כמה לולבים', type: 'number' },
        { id: 'r5', label: 'סבב קטיף 5, כמה לולבים', type: 'number' },
        { id: 'r6', label: 'סבב קטיף 6, כמה לולבים', type: 'number' },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ] }
  ],
  // תפריט: חמישה יעדים בטלפון. wide מופיע רק במחשב
  nav: [
    { href: '#/', icon: 'home', label: 'בית', key: 'home' },
    { href: '#/t/loads', icon: 'truck', label: 'ספקים', key: 'loads' },
    { href: '#/x/sort', icon: 'board', label: 'מיון', key: 'x-sort' },
    { href: '#/x/ships', icon: 'camera', label: 'משלוחים יוצאים', key: 'x-ships' },
    { href: '#/t/orders', icon: 'list', label: 'הזמנות', key: 'orders' },
    { href: '#/x/got', icon: 'check', label: 'אישור קבלת משלוח', key: 'x-got' },
    { href: '#/x/stock', icon: 'chart', label: 'מלאי', key: 'x-stock' },
    { href: '#/t/customers', icon: 'users', label: 'לקוחות', key: 'customers', wide: true },
    { href: '#/x/debts', icon: 'wallet', label: 'גביה ותשלום', key: 'x-debts', wide: true },
    { href: '#/more', icon: 'structure', label: 'עוד', key: 'more' },
    { href: '#/settings', icon: 'settings', label: 'הגדרות', key: 'settings', wide: true }
  ],
  more: [
    { view: 'agent', label: 'הסוכן', icon: 'check', sub: 'מה צריך טיפול בכל העסק, שאלות ותזכורות' },
    { view: 'notes', label: 'הערות', icon: 'chat', sub: '' },
    { view: 'returns', label: 'חזרות והתייבשות', icon: 'box', sub: 'מה חזר מהמיון ומלקוחות, ולאיזה ספק להחזיר' },
    { view: 'plots', label: 'חלקות וצפי קטיף', icon: 'structure', sub: 'כמה יצא בכל סבב בשנים קודמות, וכמה אפשר להוציא' },
    { view: 'container', label: 'כמה נכנס במכולה', icon: 'truck', sub: 'כמה קרטונים וכמה לולבים, לפי סוג המכולה' },
    { view: 'summary', label: 'סיכום והורדה לאקסל', icon: 'chart', sub: 'הוזמן, נשלח ושאר: יומי, שבועי וכללי' },
    { view: 'pack', label: 'אריזה', icon: 'box', sub: 'מה אורזים עכשיו, לפי תאריך היציאה' },
    { view: 'debts', label: 'גביה ותשלום', icon: 'wallet', sub: 'מי עוד חייב וכמה, עם תזכורת מוכנה' },
    { view: 'links', label: 'קישור לסוחרים', icon: 'chat', sub: 'הטופס שבו סוחר מזמין לבד' },
    { view: 'trash', label: 'דברים שנמחקו', icon: 'trash', sub: 'כל מה שנמחק, עם אפשרות לשחזר' },
    { href: '#/settings', label: 'הגדרות', icon: 'settings', sub: 'שם, צבע, ייצוא לאקסל וצוות' }
  ],
  quick: [], // בני ביקש בלי שורת כפתורים בדף הבית
  dashboard: {
    kpis: [
      { label: 'נשאר לגבות', calc: 'kpiDebt' },
      { label: 'הזמנות חדשות', table: 'orders', count: { status: 'חדשה' } },
      { label: 'באריזה עכשיו', table: 'orders', count: { status: 'באריזה' } },
      { label: 'יוצאות השבוע', table: 'orders', period: 'week', where: { status: ['אושרה', 'באריזה', 'מוכנה'] } }
    ],
    focus: { table: 'orders', where: { status: 'חדשה' }, label: 'מחכות לאישור' },
    upcoming: { table: 'orders', field: 'ship', days: 7 }
  },
  automations: [
    { label: 'הסוכן עובר על כל העסק ומציג מה דחוף, ומכין את הפעולה הבאה לאישור', status: 'פעיל' },
    { label: 'הזמנה של סוחר נכנסת לבד למערכת, בשלב "חדשה"', status: 'פעיל' },
    { label: 'הסוחר מקבל מייל מסודר כשההזמנה נרשמת, ועוד אחד כשהיא מאושרת', status: 'פעיל' },
    { label: 'המלאי יורד לבד לפי ההזמנות, עם התראה כשרמה עומדת להיגמר', status: 'פעיל' },
    { label: 'סכום ההזמנה והיתרה מחושבים לבד', status: 'פעיל' },
    { label: 'הודעת וואטסאפ מוכנה: ההזמנה אושרה, יצאה, או נשארה יתרה', status: 'פעיל' },
    { label: 'כל משטח שנרשם נכנס למלאי לבד, לפי סוג ואורך', status: 'פעיל' },
    { label: 'כל שינוי שלב נרשם עם תאריך, שעה ומי עשה אותו', status: 'פעיל' },
    { label: 'הלקוח רואה איפה ההזמנה עומדת, ומאשר שקיבל', status: 'פעיל' },
    { label: 'דף אריזה להדפסה לכל הזמנה', status: 'פעיל' }
  ],
  publicForms: ['orders'],
  samples: {
    grades: ['לבן', 'ירוק', 'כסף 2', 'כסף', 'כתום', 'כשר', 'שחור'].map((name, i) => ({ id: 'g' + (i + 1), name })),
    customers: [
      { id: 'c1', name: 'סוחר לדוגמה · בני ברק', kind: 'סוחר או חנות', phone: '050-0000001', city: 'בני ברק', currency: 'שקל' },
      { id: 'c2', name: 'סוחר לדוגמה · ירושלים', kind: 'סוחר או חנות', phone: '050-0000002', city: 'ירושלים', currency: 'שקל' },
      { id: 'c3', name: 'ישיבה לדוגמה', kind: 'ישיבה או ארגון', phone: '050-0000003', city: 'מודיעין עילית', currency: 'שקל' },
      { id: 'c4', name: 'בית כנסת לדוגמה', kind: 'ישיבה או ארגון', phone: '050-0000004', city: 'אשדוד', currency: 'שקל' },
      { id: 'c5', name: 'סוחר לדוגמה · ניו יורק', kind: 'חו״ל', phone: '+1 212-555-0100', city: 'ניו יורק, ארה״ב', currency: 'דולר', lang: 'אנגלית' },
      { id: 'c6', name: 'סוחר לדוגמה · לונדון', kind: 'חו״ל', phone: '+44 20 7946 0000', city: 'לונדון, אנגליה', currency: 'ליש״ט', lang: 'אנגלית' }
    ],
    orders: [
      { id: 'o1', number: 'הזמנה 101', customer: 'c1', status: 'חדשה', ship: noShabbat(5), delivery: 'הובלה בארץ', currency: 'שקל', lines: [{ g: 'g4', c: 5, u: 0, k: 40, p: 30 }, { g: 'g6', c: 8, u: 20, k: 40, p: 15 }] },
      { id: 'o2', number: 'הזמנה 102', customer: 'c5', status: 'חדשה', ship: noShabbat(3), delivery: 'משלוח לחו״ל', currency: 'דולר', lines: [{ g: 'g1', c: 20, u: 0, k: 40, p: 14 }] },
      { id: 'o3', number: 'הזמנה 103', customer: 'c3', status: 'אושרה', ship: noShabbat(2), delivery: 'הובלה בארץ', currency: 'שקל', packNote: 'לסמן על הקרטון את שם הישיבה', lines: [{ g: 'g6', c: 0, u: 150, k: 40, p: 15 }, { g: 'g5', c: 2, u: 0, k: 40, p: 20 }] },
      { id: 'o4', number: 'הזמנה 104', customer: 'c2', status: 'באריזה', ship: noShabbat(1), delivery: 'איסוף עצמי', currency: 'שקל', lines: [{ g: 'g2', c: 6, u: 0, k: 40, p: 45, d: true }, { g: 'g4', c: 3, u: 10, k: 40, p: 30 }] },
      { id: 'o5', number: 'הזמנה 105', customer: 'c6', status: 'מוכנה', ship: noShabbat(0), delivery: 'משלוח לחו״ל', currency: 'ליש״ט', lines: [{ g: 'g3', c: 12, u: 0, k: 40, p: 9, d: true }] },
      { id: 'o6', number: 'הזמנה 106', customer: 'c4', status: 'נמסרה', ship: noShabbat(-2), delivery: 'איסוף עצמי', currency: 'שקל', lines: [{ g: 'g5', c: 0, u: 80, k: 40, p: 20, d: true }] }
    ],
    suppliers: [{ id: 's1', name: 'ספק לדוגמה · הבקעה' }, { id: 's2', name: 'ספק לדוגמה · הצפון' }],
    loads: [
      { id: 'l2', number: 'משאית 2', supplier: 's2', status: 'הגיעה', date: noShabbat(0), place: 'טירת צבי', items: [{ id: 'a', plot: 'חלקה לדוגמה 3', len: 'רגיל', qty: 760, ret: 0 }] },
      { id: 'l1', number: 'משאית 1', supplier: 's1', status: 'במיון', date: noShabbat(-1), place: 'רחוב', docNo: '1001', items: [{ id: 'a', plot: 'חלקה לדוגמה 1', len: 'ארוך', qty: 1200, ret: 0, state: 'טרי' }, { id: 'b', plot: 'חלקה לדוגמה 2', len: 'רגיל', qty: 440, ret: 0 }], prices: { a: 25, b: 20 } }
    ],
    pallets: [
      { id: 'pl1', code: 'K1', load: 'l1', date: noShabbat(0), lines: [{ g: 'g4', len: 'ארוך', t: 'קרטון', n: 20, k: 35, who: '' }, { g: 'g2', len: 'ארוך', t: 'קרטון', n: 5, k: 40, who: 'סוחר לדוגמה · לונדון' }, { g: 'g2', len: 'רגיל', t: 'בודדים', n: 60, k: 1, who: '' }] }
    ],
    intake: ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'].map((grade, i) => ({ id: 'i' + i, grade, kind: 'כניסה', qty: 1000, date: noShabbat(-7), source: 'דוגמה' })),
    payments: [
      { id: 'p1', customer: 'c3', order: 'o3', date: noShabbat(-3), method: 'העברה', currency: 'שקל', amount: 2000 },
      { id: 'p2', customer: 'c2', order: 'o4', date: noShabbat(-2), method: 'צ׳ק', currency: 'שקל', amount: 10000 },
      { id: 'p3', customer: 'c6', order: 'o5', date: noShabbat(-4), method: 'העברה', currency: 'ליש״ט', amount: 2000 },
      { id: 'p4', customer: 'c4', order: 'o6', date: noShabbat(-2), method: 'מזומן', currency: 'שקל', amount: 1600 }
    ]
  }
};
