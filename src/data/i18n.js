// Two full locales, `vi` and `en`, switched via the navbar's language toggle
// (see src/js/navbar.js) which calls setLocale() and then fully remounts the
// app (see main.js) — this file only holds data and the active-locale
// pointer, it does not itself trigger any re-render.
//
// Keys that no template read were removed (stack.tag, cardFan.eyebrow/desc,
// download.title and the two per-store titles, faq.title, footer.awardCaption,
// footer.portraitAlt, moneyDrop.brand, moneyDrop.notification.bank/bankApp,
// resLink.chat.timeNew, and intro.titles[].desc). They shipped in the bundle in
// both locales while being unreachable; anything reintroduced here should have a
// template reading it in the same change.

export const locales = {
  vi: {
    nav: {
      intro: 'Giới thiệu',
      feature: 'Tính năng',
      download: 'Tải xuống',
      faq: 'Câu hỏi',
      // Accessible names for the mobile menu button and the language group. Not
      // visible copy — they are read by assistive tech only.
      menuLabel: 'Mở menu điều hướng',
      langLabel: 'Chọn ngôn ngữ',
    },
    hero: {
      headline: 'Không cần chạm\nnên không phải chờ.',
      cta: 'Tải ngay',
    },
    stack: {
      title: 'CasOne',
      overlayLeft: 'THANH TOÁN',
      overlayRight: 'KHÔNG CHẠM',
    },
    intro: {
      // `key` selects which live screen renders in the phone mockup (see
      // LIVE_SCREEN_SLOTS in js/sections/intro.js); `label` is the visible title.
      titles: [
        { key: 'scanner', label: 'MoneyDrop' },
        { key: 'account', label: 'VoicePay' },
        { key: 'contact', label: 'ResLink' },
      ],
    },
    // Copy for the live MoneyDrop screen loop (see moneyDropScreen.js). Mirrors
    // the real app's radar screen exactly, so this is real product copy, not
    // placeholder.
    moneyDrop: {
      amountPlaceholder: 'Số tiền nhận',
      amountValue: '20.000 đ',
      confirm: 'Xác nhận',
      receivedLabel: 'số tiền nhận',
      nearbyTitle: 'NGƯỜI DÙNG QUANH ĐÂY',
      nearbyEmpty: 'Chưa tìm thấy ai — đang tiếp tục quét.',
      // The RECIPIENT's notification screen — the incoming request card the
      // other device shows the instant the sender confirms. Same person as the
      // ResLink QR sheet, since both features share one fictional account
      // holder.
      notification: {
        sender: 'Đỗ Minh Nhật',
        message: 'đang vòi bạn 20.000đ',
        time: '10:12',
      },
    },
    // Copy for the live VoicePay screen loop (see voicePayScreen.js). Mirrors
    // the real app's navbar/mic screen.
    voicePay: {
      listening: 'Đang lắng nghe',
      contacts: 'Liên hệ',
      account: 'Tài khoản',
    },
    // Copy for the live ResLink screen loop (see resLinkScreen.js). Mirrors the
    // real app's "receive by QR" sheet and its add-amount / share-link flow.
    resLink: {
      sheetTitle: 'Nhận tiền qua mã QR',
      holder: 'ĐỖ MINH NHẬT',
      // Masked: only the first 4 and last 3 digits are shown. The reference
      // screenshots contain a real account number, and this screen is a public
      // marketing asset, so the middle is starred out rather than reproduced.
      accountNo: '9633••••••••952',
      bank: 'BIDV',
      addAmount: 'Thêm số tiền',
      dialogTitle: 'Nhập số tiền',
      dialogDesc: 'Người quét mã sẽ thấy sẵn số tiền này, không cần tự nhập.',
      amountZero: '000 đ',
      amountValue: '20.000 đ',
      done: 'Xong',
      editAmount: 'Sửa số tiền',
      clearAmount: 'Xóa số tiền',
      shareLink: 'Chia sẻ link',
      shareAppTitle: 'CasOne — Chuyển tiền',
      copyUrl: 'Chép URL',
      shared: 'Đã chia sẻ link',
      // Share-sheet rows — a contacts row above an apps row, each labelled and
      // clipped at the right edge like the real OS sheet. `badge` is the little
      // messenger-app chip on a contact avatar.
      shareContacts: [
        { name: 'My Documents', color: '#3b82f6', badge: 'zalo' },
        { name: 'CasOne', color: '#7c8a99', badge: 'zalo' },
        { name: 'Bố', color: '#b08236', badge: 'zalo' },
        { name: 'Mẹ', color: '#c2483c', badge: 'messenger' },
        { name: 'Minh Nhật', color: '#9aa3ad', badge: 'messenger' },
      ],
      shareApps: [
        { name: 'Chia sẻ nhanh', color: '#2f7de1' },
        { name: 'Zalo', color: '#ffffff' },
        { name: 'Facebook', color: '#1877f2' },
        { name: 'Google', color: '#ffffff' },
        { name: 'Messenger', color: '#0084ff' },
      ],
      // The chat the link lands in — the payoff of the whole ResLink flow.
      chat: {
        title: 'CasOne',
        subtitle: 'Bấm để xem thông tin',
        sender: 'Duy Khoa (CasOne Dev)',
        timeOld: '20:55',
        dayOld: '20:55 Hôm nay',
        dayNew: '23:36 Hôm nay',
        // The incoming message is the ASK that motivates the whole flow, which
        // makes the story legible: someone requests a transfer link, and the
        // user shares one back.
        askText: 'gửi bọn tui link chuyển tiền đi ông',
        linkDomain: 'cas-one.dev.casso',
        linkTitle: 'CasOne — Chuyển tiền',
        received: 'Đã nhận',
        inputPlaceholder: 'Tin nhắn',
      },
    },
    cardFan: {
      title: 'Liên kết nhiều tài khoản ngân hàng với CasCard',
      // Sample cardholder printed on the CasCard face, carried over from the
      // design template. Placeholder data, but it lives here rather than in the
      // component because it is visible copy on the card.
      holder: 'Do Minh Nhat',
      phone: '0987654321',
      cardAlt: 'Mặt thẻ CasCard',
    },
    adsStack: {
      items: [
        {
          headline: 'Tốc Độ Của Sự Tin Cậy',
          sub: 'Đồng hành cùng những thương hiệu dẫn đầu, trải nghiệm như tốc độ đường đua.',
        },
        {
          headline: 'Kết Nối Không Giới Hạn',
          sub: 'Ở bất cứ đâu, chuyển tiền dễ dàng để bạn tận hưởng mọi chuyến đi.',
        },
        {
          headline: 'Vươn Tầm Quốc Tế',
          sub: 'Lựa chọn thanh toán được tin dùng bởi hàng triệu người dùng toàn cầu.',
        },
        {
          headline: 'Hệ Thống Tối Ưu',
          sub: 'Mọi giao dịch được xử lý trong tích tắc, tiết kiệm thời gian cho những điều quan trọng hơn.',
        },
        {
          headline: 'Đồng Hành Mỗi Chặng Đường',
          sub: 'Trên mọi hành trình, sẵn sàng giúp bạn ít thao tác nhất để không trễ giờ.',
        },
      ],
    },
    download: {
      heroHeadline: 'Để mọi trải nghiệm của bạn mượt hơn',
      android: {
        ctaLine1: 'Tải xuống cho',
        ctaLine2: 'Android',
      },
      ios: {
        ctaLine1: 'Tải xuống cho',
        ctaLine2: 'iOS',
      },
    },
    faq: {
      items: [
        {
          q: 'Chuyển tiền mà không cần xác nhận gì thì lỡ bấm nhầm sao?',
          a: 'Với QR có sẵn số tiền, bạn thấy đúng số tiền và đúng người nhận trước khi tiền đi. Với tính năng chuyển tự động, CasOne hiển thị đếm ngược để bạn hủy kịp nếu đổi ý.',
        },
        {
          q: 'Ứng dụng này giữ tiền của tôi không?',
          a: 'Không. CasOne không phải ví, không lưu tiền. Tiền vẫn ở tài khoản ngân hàng hoặc ví của bạn — CasOne chỉ thực hiện lệnh chuyển khi bạn muốn.',
        },
        {
          q: 'Mất điện thoại thì sao?',
          a: 'Báo ngay để CasOne khóa tài khoản. Ngưỡng mặc định không cần xác thực chỉ là 50.000đ, bạn có thể điều chỉnh thấp hơn hoặc về 0 trong cài đặt bất cứ lúc nào.',
        },
        {
          q: 'Dùng được ngay hay phải thiết lập nhiều thứ?',
          a: 'Đăng ký một lần, liên kết tài khoản ngân hàng, xong. Mở app là màn hình quét QR chờ sẵn — không cần điều hướng, không cần đăng nhập lại mỗi lần.',
        },
        {
          q: 'Chỉ dùng được khi có mã QR thôi à?',
          a: 'Không. Bạn có thể chuyển cho người quen trong danh sách gợi ý, tìm theo số điện thoại, hoặc dùng Bluetooth để chuyển cho người đang đứng gần mà không cần QR hay số tài khoản.',
        },
      ],
    },
    footer: {
      tagline: 'Ít chạm hơn, chìm đắm vào trải nghiệm CasOne.',
      ctaLabel: 'Tải ứng dụng',
      androidCta: 'Android',
      iosCta: 'iOS',
      ctaLine1: 'Tải xuống cho',
      contactLabel: 'Liên hệ',
      followLabel: 'Theo dõi',
      ecosystemLabel: 'Hệ sinh thái',
      ecosystemLink: 'Khám phá hệ sinh thái Casso',
      awardAlt: 'Awwwards — Site of the Day',
      // Attribution required on the product page: CasOne is a product of Casso,
      // not an independent company.
      parentNote: 'CasOne là sản phẩm thuộc Casso.',
      copyright: '© {year} Casso. Bảo lưu mọi quyền.',
    },
  },
  en: {
    nav: {
      intro: 'Overview',
      feature: 'Features',
      download: 'Download',
      faq: 'FAQ',
      menuLabel: 'Open navigation menu',
      langLabel: 'Select language',
    },
    hero: {
      headline: 'No touching,\nso no waiting.',
      cta: 'Get the app',
    },
    stack: {
      title: 'CasOne',
      overlayLeft: 'CONTACTLESS',
      overlayRight: 'PAYMENTS',
    },
    intro: {
      titles: [
        { key: 'scanner', label: 'MoneyDrop' },
        { key: 'account', label: 'VoicePay' },
        { key: 'contact', label: 'ResLink' },
      ],
    },
    // Mirrors the vi copy's structure exactly — same screen, same beats, see
    // the vi block above for what each key renders.
    moneyDrop: {
      amountPlaceholder: 'Amount to receive',
      amountValue: '$20.00',
      confirm: 'Confirm',
      receivedLabel: 'amount received',
      nearbyTitle: 'PEOPLE NEARBY',
      nearbyEmpty: 'No one found yet — still scanning.',
      notification: {
        sender: 'Do Minh Nhat',
        message: 'is requesting $20.00 from you',
        time: '10:12',
      },
    },
    voicePay: {
      listening: 'Listening',
      contacts: 'Contacts',
      account: 'Account',
    },
    resLink: {
      sheetTitle: 'Receive via QR code',
      holder: 'DO MINH NHAT',
      accountNo: '9633••••••••952',
      bank: 'BIDV',
      addAmount: 'Add an amount',
      dialogTitle: 'Enter an amount',
      dialogDesc:
        'Whoever scans the code will see this amount already filled in — no typing needed on their end.',
      amountZero: '$0.00',
      amountValue: '$20.00',
      done: 'Done',
      editAmount: 'Edit amount',
      clearAmount: 'Clear amount',
      shareLink: 'Share link',
      shareAppTitle: 'CasOne — Send money',
      copyUrl: 'Copy URL',
      shared: 'Link shared',
      shareContacts: [
        { name: 'My Documents', color: '#3b82f6', badge: 'zalo' },
        { name: 'CasOne', color: '#7c8a99', badge: 'zalo' },
        { name: 'Dad', color: '#b08236', badge: 'zalo' },
        { name: 'Mom', color: '#c2483c', badge: 'messenger' },
        { name: 'Minh Nhat', color: '#9aa3ad', badge: 'messenger' },
      ],
      shareApps: [
        { name: 'Quick Share', color: '#2f7de1' },
        { name: 'Zalo', color: '#ffffff' },
        { name: 'Facebook', color: '#1877f2' },
        { name: 'Google', color: '#ffffff' },
        { name: 'Messenger', color: '#0084ff' },
      ],
      chat: {
        title: 'CasOne',
        subtitle: 'Tap for group info',
        sender: 'Duy Khoa (CasOne Dev)',
        timeOld: '8:55 PM',
        dayOld: '8:55 PM Today',
        dayNew: '11:36 PM Today',
        askText: 'hey send us that payment link',
        linkDomain: 'cas-one.dev.casso',
        linkTitle: 'CasOne — Send money',
        received: 'Received',
        inputPlaceholder: 'Message',
      },
    },
    cardFan: {
      title: 'Link every bank account to a single CasCard',
      holder: 'Do Minh Nhat',
      phone: '0987654321',
      cardAlt: 'CasCard face',
    },
    adsStack: {
      items: [
        {
          headline: 'The Speed of Trust',
          sub: 'Trusted by leading brands, moving at the pace of a race track.',
        },
        {
          headline: 'Connected, Without Limits',
          sub: 'Send money with ease wherever you are, so you can enjoy every trip.',
        },
        {
          headline: 'Trusted Worldwide',
          sub: 'A payment choice trusted by millions of users across the globe.',
        },
        {
          headline: 'Built to Perform',
          sub: 'Every transaction clears in an instant, saving time for what matters more.',
        },
        {
          headline: 'With You Every Step',
          sub: 'On every journey, ready to help you move faster with fewer taps.',
        },
      ],
    },
    download: {
      heroHeadline: 'For a smooth experience',
      android: {
        ctaLine1: 'Download for',
        ctaLine2: 'Android',
      },
      ios: {
        ctaLine1: 'Download for',
        ctaLine2: 'iOS',
      },
    },
    faq: {
      items: [
        {
          q: 'What if I tap the wrong thing when sending money without confirming?',
          a: 'With a QR code that already has the amount set, you see the exact amount and the exact recipient before any money moves. For auto-transfers, CasOne shows a countdown so you can cancel in time if you change your mind.',
        },
        {
          q: 'Does this app hold my money?',
          a: 'No. CasOne isn’t a wallet and doesn’t store funds. Your money stays in your bank account or e-wallet — CasOne only carries out a transfer when you ask it to.',
        },
        {
          q: 'What happens if I lose my phone?',
          a: 'Report it right away and CasOne locks the account. The default no-verification threshold is only $2, and you can lower it — or set it to zero — in settings at any time.',
        },
        {
          q: 'Can I use it right away, or is there a lot of setup?',
          a: 'Sign up once, link your bank account, and you’re done. Opening the app takes you straight to the QR scanner — no extra navigation, no re-logging in every time.',
        },
        {
          q: 'Can I only pay someone if I have a QR code?',
          a: 'No. You can send to a suggested contact, look someone up by phone number, or use Bluetooth to pay someone standing nearby — no QR code or account number required.',
        },
      ],
    },
    footer: {
      tagline: 'Fewer taps, more of the CasOne experience.',
      ctaLabel: 'Get the app',
      androidCta: 'Android',
      iosCta: 'iOS',
      ctaLine1: 'Download for',
      contactLabel: 'Contact',
      followLabel: 'Follow',
      ecosystemLabel: 'Ecosystem',
      ecosystemLink: 'Explore the Casso ecosystem',
      awardAlt: 'Awwwards — Site of the Day',
      parentNote: 'CasOne is a product of Casso.',
      copyright: '© {year} Casso. All rights reserved.',
    },
  },
};

export const DEFAULT_LOCALE = 'vi';

// A plain mutable module binding, not a reactive store: nothing here
// triggers a re-render when it changes. Switching locale is the caller's
// job (see setLocale + navbar.js's toggle, which calls it and then remounts
// the whole app via main.js's mountApp() so every t() call re-reads the new
// value) — this file only tracks which locale is active right now.
export let currentLocale = DEFAULT_LOCALE;

export function setLocale(locale) {
  if (!locales[locale]) return;
  currentLocale = locale;
  /* Keep the document's declared language in step with the copy on screen. The
     page shipped as lang="vi" permanently, so switching to English left every
     screen reader announcing English text with Vietnamese pronunciation rules,
     and told crawlers and in-browser translation the wrong thing. This is the
     only DOM write in this module, and it is here rather than in the navbar
     because the invariant is "the locale and <html lang> agree", not "the
     toggle also does some housekeeping". */
  document.documentElement.lang = locale;
}

export function t(path) {
  const dict = locales[currentLocale];
  const value = path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), dict);

  // Dev-only: a typo'd or removed key otherwise renders the string "undefined"
  // straight into the markup, which is easy to miss in a section that is only
  // visible part-way down a long scroll. Stripped from production builds.
  if (import.meta.env.DEV && value === undefined) {
    console.warn(`[i18n] missing key "${path}" for locale "${currentLocale}"`);
  }

  return value;
}
