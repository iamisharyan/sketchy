export type LanguageCode = 'en' | 'hi' | 'es' | 'fr' | 'de' | 'ar';

export interface TranslationDict {
  appName: string;
  tagline: string;
  dashboard: string;
  templates: string;
  onboardingTour: string;
  newBoard: string;
  importFile: string;
  exportFile: string;
  shareCollab: string;
  present: string;
  undo: string;
  redo: string;
  searchBoards: string;
  allBoards: string;
  starred: string;
  recent: string;
  folders: string;
  newFolder: string;
  duplicate: string;
  delete: string;
  openBoard: string;
  accessibility: string;
  highContrast: string;
  reducedMotion: string;
  colorBlindPalette: string;
  theme: string;
  language: string;
  plugins: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  blankBoard: string;
  startTour: string;
  tourNext: string;
  tourPrev: string;
  tourDone: string;
}

export const en: TranslationDict = {
  appName: 'SketchForge',
  tagline: 'Hand-drawn charm meets structured diagramming power',
  dashboard: 'Boards Dashboard',
  templates: 'Templates',
  onboardingTour: 'Interactive Tour',
  newBoard: 'New Board',
  importFile: 'Import',
  exportFile: 'Export',
  shareCollab: 'Share & Collaborate',
  present: 'Present',
  undo: 'Undo',
  redo: 'Redo',
  searchBoards: 'Search boards...',
  allBoards: 'All Boards',
  starred: 'Starred',
  recent: 'Recent',
  folders: 'Folders',
  newFolder: 'New Folder',
  duplicate: 'Duplicate',
  delete: 'Delete',
  openBoard: 'Open Board',
  accessibility: 'Accessibility & Preferences',
  highContrast: 'High Contrast Mode',
  reducedMotion: 'Reduced Motion',
  colorBlindPalette: 'Color-Blind Safe Palette',
  theme: 'Theme',
  language: 'Language',
  plugins: 'Plugins',
  welcomeTitle: 'Welcome to SketchForge',
  welcomeSubtitle: 'Start from a curated template or open a blank infinite canvas.',
  blankBoard: 'Blank Canvas',
  startTour: 'Take Interactive Tour',
  tourNext: 'Next',
  tourPrev: 'Back',
  tourDone: 'Finish Tour',
};

export const hi: TranslationDict = {
  appName: 'स्केचफोर्ज (SketchForge)',
  tagline: 'हाथ से बने आकर्षण और संरचित डायग्रामिंग की शक्ति',
  dashboard: 'बोर्ड डैशबोर्ड',
  templates: 'टेम्पलेट्स',
  onboardingTour: 'इंटरैक्टिव टूर',
  newBoard: 'नया बोर्ड',
  importFile: 'आयात करें',
  exportFile: 'निर्यात करें',
  shareCollab: 'शेयर और सहयोग',
  present: 'प्रस्तुत करें',
  undo: 'पूर्ववत करें',
  redo: 'फिर से करें',
  searchBoards: 'बोर्ड खोजें...',
  allBoards: 'सभी बोर्ड',
  starred: 'पसंदीदा',
  recent: 'हाल ही के',
  folders: 'फ़ोल्डर',
  newFolder: 'नया फ़ोल्डर',
  duplicate: 'डुप्लिकेट',
  delete: 'हटाएं',
  openBoard: 'बोर्ड खोलें',
  accessibility: 'सुलभता और प्राथमिकताएं',
  highContrast: 'उच्च कंट्रास्ट मोड',
  reducedMotion: 'कम मोशन',
  colorBlindPalette: 'कलर-ब्लाइंड सुरक्षित पैलेट',
  theme: 'थीम',
  language: 'भाषा',
  plugins: 'प्लगइन्स',
  welcomeTitle: 'SketchForge में आपका स्वागत है',
  welcomeSubtitle: 'एक टेम्पलेट से शुरू करें या खाली अनंत कैनवास खोलें।',
  blankBoard: 'खाली कैनवास',
  startTour: 'इंटरैक्टिव टूर शुरू करें',
  tourNext: 'अगला',
  tourPrev: 'पीछे',
  tourDone: 'टूर समाप्त करें',
};

export const es: TranslationDict = {
  appName: 'SketchForge',
  tagline: 'Encanto hecho a mano con potencia de diagramación estructurada',
  dashboard: 'Panel de Tableros',
  templates: 'Plantillas',
  onboardingTour: 'Tour Interactivo',
  newBoard: 'Nuevo Tablero',
  importFile: 'Importar',
  exportFile: 'Exportar',
  shareCollab: 'Compartir y Colaborar',
  present: 'Presentar',
  undo: 'Deshacer',
  redo: 'Rehacer',
  searchBoards: 'Buscar tableros...',
  allBoards: 'Todos los Tableros',
  starred: 'Destacados',
  recent: 'Recientes',
  folders: 'Carpetas',
  newFolder: 'Nueva Carpeta',
  duplicate: 'Duplicar',
  delete: 'Eliminar',
  openBoard: 'Abrir Tablero',
  accessibility: 'Accesibilidad y Preferencias',
  highContrast: 'Modo Alto Contraste',
  reducedMotion: 'Movimiento Reducido',
  colorBlindPalette: 'Paleta para Daltonismo',
  theme: 'Tema',
  language: 'Idioma',
  plugins: 'Complementos',
  welcomeTitle: 'Bienvenido a SketchForge',
  welcomeSubtitle: 'Comienza desde una plantilla o abre un lienzo infinito en blanco.',
  blankBoard: 'Lienzo en Blanco',
  startTour: 'Iniciar Tour Interactivo',
  tourNext: 'Siguiente',
  tourPrev: 'Atrás',
  tourDone: 'Finalizar Tour',
};

export const fr: TranslationDict = {
  appName: 'SketchForge',
  tagline: 'Charme dessiné à la main et puissance de diagramme structuré',
  dashboard: 'Tableau des Projets',
  templates: 'Modèles',
  onboardingTour: 'Visite Interactive',
  newBoard: 'Nouveau Tableau',
  importFile: 'Importer',
  exportFile: 'Exporter',
  shareCollab: 'Partager et Collaborer',
  present: 'Présenter',
  undo: 'Annuler',
  redo: 'Rétablir',
  searchBoards: 'Rechercher des tableaux...',
  allBoards: 'Tous les Tableaux',
  starred: 'Favoris',
  recent: 'Récents',
  folders: 'Dossiers',
  newFolder: 'Nouveau Dossier',
  duplicate: 'Dupliquer',
  delete: 'Supprimer',
  openBoard: 'Ouvrir',
  accessibility: 'Accessibilité et Préférences',
  highContrast: 'Contraste Élevé',
  reducedMotion: 'Mouvement Réduit',
  colorBlindPalette: 'Palette Daltonien',
  theme: 'Thème',
  language: 'Langue',
  plugins: 'Extensions',
  welcomeTitle: 'Bienvenue sur SketchForge',
  welcomeSubtitle: 'Démarrez avec un modèle ou ouvrez une toile infinie vierge.',
  blankBoard: 'Toile Vierge',
  startTour: 'Démarrer la Visite',
  tourNext: 'Suivant',
  tourPrev: 'Précédent',
  tourDone: 'Terminer',
};

export const de: TranslationDict = {
  appName: 'SketchForge',
  tagline: 'Handgezeichneter Charme trifft strukturierte Diagramm-Power',
  dashboard: 'Board-Übersicht',
  templates: 'Vorlagen',
  onboardingTour: 'Interaktive Tour',
  newBoard: 'Neues Board',
  importFile: 'Importieren',
  exportFile: 'Exportieren',
  shareCollab: 'Teilen & Zusammenarbeiten',
  present: 'Präsentieren',
  undo: 'Rückgängig',
  redo: 'Wiederholen',
  searchBoards: 'Boards durchsuchen...',
  allBoards: 'Alle Boards',
  starred: 'Favoriten',
  recent: 'Zuletzt geöffnet',
  folders: 'Ordner',
  newFolder: 'Neuer Ordner',
  duplicate: 'Duplizieren',
  delete: 'Löschen',
  openBoard: 'Board öffnen',
  accessibility: 'Barrierefreiheit & Einstellungen',
  highContrast: 'Hoher Kontrast',
  reducedMotion: 'Reduzierte Bewegung',
  colorBlindPalette: 'Farbenblinden-Palette',
  theme: 'Design',
  language: 'Sprache',
  plugins: 'Plugins',
  welcomeTitle: 'Willkommen bei SketchForge',
  welcomeSubtitle: 'Starte mit einer Vorlage oder öffne eine leere Leinwand.',
  blankBoard: 'Leere Leinwand',
  startTour: 'Tour starten',
  tourNext: 'Weiter',
  tourPrev: 'Zurück',
  tourDone: 'Tour beenden',
};

export const ar: TranslationDict = {
  appName: 'SketchForge',
  tagline: 'جمال الرسم اليدوي مع قوة المخططات الاحترافية',
  dashboard: 'لوحة المشاريع',
  templates: 'القوالب',
  onboardingTour: 'جولة تفاعلية',
  newBoard: 'لوحة جديدة',
  importFile: 'استيراد',
  exportFile: 'تصدير',
  shareCollab: 'مشاركة وتعاون',
  present: 'عرض تقديمي',
  undo: 'تراجع',
  redo: 'إعادة',
  searchBoards: 'ابحث في اللوحات...',
  allBoards: 'كل اللوحات',
  starred: 'المفضلة',
  recent: 'الأخيرة',
  folders: 'المجلدات',
  newFolder: 'مجلد جديد',
  duplicate: 'تكرار',
  delete: 'حذف',
  openBoard: 'فتح اللوحة',
  accessibility: 'إمكانية الوصول والتفضيلات',
  highContrast: 'وضع التباين العالي',
  reducedMotion: 'تقليل الحركة',
  colorBlindPalette: 'ألوان متوافقة لعمى الألوان',
  theme: 'المظهر',
  language: 'اللغة',
  plugins: 'الإضافات',
  welcomeTitle: 'مرحباً بك في SketchForge',
  welcomeSubtitle: 'ابدأ من قالب جاهز أو افتح مساحة عمل فارغة.',
  blankBoard: 'لوحة فارغة',
  startTour: 'ابدأ الجولة التفاعلية',
  tourNext: 'التالي',
  tourPrev: 'السابق',
  tourDone: 'إنهاء الجولة',
};
