import type { ProductConfig } from '../types.ts';

// Self-paced courses sold as PDF / EPUB e-books (plus code where noted).
// Page structure follows a typical online-course listing: what you'll
// learn → curriculum → requirements → description → audience. All copy
// is original.
//
// Prices are integer US cents and are PLACEHOLDERS pending client sign-off.

export const COURSES: ProductConfig[] = [
  {
    id: 'ml-foundations',
    slug: 'machine-learning-foundations',
    category: 'courses',
    status: 'active',
    featured: true,
    title: { en: 'Machine Learning Foundations: Python & R in Practice' },
    subtitle: {
      en: 'Learn to build, evaluate and improve machine learning models in Python and R, with ready-to-run code templates for every technique.',
    },
    coverLabel: { en: 'Machine Learning Foundations' },
    facts: { level: 'beginner', formats: ['pdf', 'epub', 'code'], pages: 420, contentLanguage: 'en' },
    options: [{ id: 'standard', label: { en: 'E-book + code templates' }, price: 4999 }],
    deliverables: [
      { key: 'pdf', label: { en: 'E-book (PDF)', tr: 'E-kitap (PDF)' }, file: 'ml-foundations/machine-learning-foundations.pdf' },
      { key: 'epub', label: { en: 'E-book (EPUB)', tr: 'E-kitap (EPUB)' }, file: 'ml-foundations/machine-learning-foundations.epub' },
      { key: 'code', label: { en: 'Code templates (ZIP)', tr: 'Kod şablonları (ZIP)' }, file: 'ml-foundations/machine-learning-foundations-code.zip' },
    ],
    highlights: {
      en: [
        'Prepare real-world datasets: missing values, categorical encoding, feature scaling and train/test splits',
        'Build and compare regression models, from simple linear regression to random forests',
        'Classify data with logistic regression, k-nearest neighbours, support vector machines, naive Bayes and tree ensembles',
        'Segment customers and products with k-means and hierarchical clustering',
        'Find purchasing patterns with association rule learning (Apriori and Eclat)',
        'Solve explore-versus-exploit problems with Upper Confidence Bound and Thompson Sampling',
        'Turn text into features and classify it with a bag-of-words NLP pipeline',
        'Train your first artificial and convolutional neural networks',
        'Reduce dimensionality with PCA, LDA and kernel PCA',
        'Choose and tune models with k-fold cross-validation, grid search and gradient boosting',
      ],
    },
    curriculum: [
      { title: { en: 'Getting started: tools, setup and data preprocessing' }, lessons: 7 },
      { title: { en: 'Regression: predicting continuous values' }, lessons: 9 },
      { title: { en: 'Classification: predicting categories' }, lessons: 10 },
      { title: { en: 'Clustering: finding structure without labels' }, lessons: 5 },
      { title: { en: 'Association rule learning' }, lessons: 4 },
      { title: { en: 'Reinforcement learning for decision problems' }, lessons: 4 },
      { title: { en: 'Natural language processing' }, lessons: 5 },
      { title: { en: 'Deep learning: ANNs and CNNs' }, lessons: 8 },
      { title: { en: 'Dimensionality reduction' }, lessons: 5 },
      { title: { en: 'Model selection, tuning and boosting' }, lessons: 6 },
    ],
    requirements: {
      en: [
        'High-school level mathematics',
        'No prior programming experience required: installation and setup for Python and R are covered in module 1',
        'A computer running Windows, macOS or Linux',
      ],
    },
    audience: {
      en: [
        'Anyone curious about machine learning who wants a practical, hands-on start',
        'Students looking for a structured companion to university coursework',
        'Analysts who want to move from spreadsheets to predictive models',
        'Developers who want to add machine learning to their toolkit',
        'Founders and managers who want to understand what their data teams build',
      ],
    },
    description: {
      en: [
        'This course is a practical introduction to machine learning. Each chapter introduces one technique, explains the intuition behind it in plain language, and then walks through a complete working example in both Python and R. You see how the model is built and also how to judge whether it is any good.',
        'Every technique ships with a code template you can reuse on your own data. Swap in your dataset, adjust a few lines and you have a working model. The templates follow the same structure throughout, so once you know one you can read them all.',
        'The material is organised so you can read it front to back as a complete course, or jump straight to the chapter you need. Exercises at the end of each module help you check your understanding before moving on.',
      ],
    },
  },
  {
    id: 'deep-learning-python',
    slug: 'deep-learning-with-python',
    category: 'courses',
    status: 'active',
    title: { en: 'Deep Learning with Python: Neural Networks from First Principles' },
    subtitle: {
      en: 'Understand how neural networks really learn, then build, train and deploy them in Python, from a single neuron to modern architectures.',
    },
    coverLabel: { en: 'Deep Learning with Python' },
    facts: { level: 'intermediate', formats: ['pdf', 'epub', 'code'], pages: 360, contentLanguage: 'en' },
    options: [{ id: 'standard', label: { en: 'E-book + code templates' }, price: 4499 }],
    deliverables: [
      { key: 'pdf', label: { en: 'E-book (PDF)', tr: 'E-kitap (PDF)' }, file: 'deep-learning-python/deep-learning-with-python.pdf' },
      { key: 'epub', label: { en: 'E-book (EPUB)', tr: 'E-kitap (EPUB)' }, file: 'deep-learning-python/deep-learning-with-python.epub' },
      { key: 'code', label: { en: 'Code templates (ZIP)', tr: 'Kod şablonları (ZIP)' }, file: 'deep-learning-python/deep-learning-with-python-code.zip' },
    ],
    highlights: {
      en: [
        'Explain how a neural network learns: forward pass, loss, gradients and backpropagation',
        'Build a fully connected network from scratch with NumPy, then with a modern framework',
        'Choose activation functions, optimisers and learning-rate schedules with confidence',
        'Fight overfitting with regularisation, dropout, batch normalisation and early stopping',
        'Classify images with convolutional neural networks',
        'Model sequences and text with recurrent networks and attention',
        'Reuse pre-trained models with transfer learning',
        'Package a trained model behind a simple prediction API',
      ],
    },
    curriculum: [
      { title: { en: 'Neural network fundamentals' }, lessons: 6 },
      { title: { en: 'Building your first network from scratch' }, lessons: 5 },
      { title: { en: 'Training well: losses, optimisers and regularisation' }, lessons: 7 },
      { title: { en: 'Convolutional networks for images' }, lessons: 7 },
      { title: { en: 'Sequences: recurrent networks and attention' }, lessons: 6 },
      { title: { en: 'Transfer learning and fine-tuning' }, lessons: 4 },
      { title: { en: 'Autoencoders and representation learning' }, lessons: 4 },
      { title: { en: 'From notebook to production' }, lessons: 4 },
    ],
    requirements: {
      en: [
        'Comfortable reading and writing basic Python',
        'Familiarity with core machine learning ideas (training data, overfitting); our Machine Learning Foundations course covers these',
        'Some algebra; the calculus you need is explained as you go',
      ],
    },
    audience: {
      en: [
        'Developers and analysts ready to go beyond classical machine learning',
        'Students who want an intuitive explanation behind the equations',
        'Engineers who need to evaluate or deploy deep learning models at work',
      ],
    },
    description: {
      en: [
        'Most deep learning material either drowns you in mathematics or hides everything behind a library call. This course takes the middle path. You build a small network by hand first so that nothing feels like magic, and then move to the tools professionals use.',
        'Each architecture is introduced through a concrete problem, such as recognising images, predicting the next value in a series or classifying text. You train a working model, read its learning curves and improve it step by step.',
        'The final module shows how to save a trained model and serve predictions from it, so your work does not stay in a notebook.',
      ],
    },
  },
  {
    id: 'data-science-python',
    slug: 'data-science-with-python',
    category: 'courses',
    status: 'active',
    title: { en: 'Data Science with Python: From Raw Data to Clear Answers' },
    subtitle: {
      en: 'Clean, explore, visualise and explain data with Python, pandas and practical statistics, through real-world projects from start to finish.',
    },
    coverLabel: { en: 'Data Science with Python' },
    facts: { level: 'beginner', formats: ['pdf', 'epub', 'code'], pages: 300, contentLanguage: 'en' },
    options: [{ id: 'standard', label: { en: 'E-book + datasets' }, price: 3999 }],
    deliverables: [
      { key: 'pdf', label: { en: 'E-book (PDF)', tr: 'E-kitap (PDF)' }, file: 'data-science-python/data-science-with-python.pdf' },
      { key: 'epub', label: { en: 'E-book (EPUB)', tr: 'E-kitap (EPUB)' }, file: 'data-science-python/data-science-with-python.epub' },
      { key: 'datasets', label: { en: 'Code and datasets (ZIP)', tr: 'Kod ve veri setleri (ZIP)' }, file: 'data-science-python/data-science-with-python-datasets.zip' },
    ],
    highlights: {
      en: [
        'Write clean, readable Python for everyday data work',
        'Load, reshape, join and aggregate data with pandas',
        'Detect and fix missing, duplicated and inconsistent records',
        'Explore datasets systematically and spot what matters',
        'Build clear charts that support a decision rather than decorate a slide',
        'Apply the statistics you actually need: distributions, confidence intervals and A/B tests',
        'Present findings as a short, well-structured report',
      ],
    },
    curriculum: [
      { title: { en: 'Python essentials for data work' }, lessons: 6 },
      { title: { en: 'Numerical computing with NumPy' }, lessons: 4 },
      { title: { en: 'Data wrangling with pandas' }, lessons: 8 },
      { title: { en: 'Cleaning messy data' }, lessons: 5 },
      { title: { en: 'Exploratory data analysis' }, lessons: 5 },
      { title: { en: 'Visualisation that communicates' }, lessons: 6 },
      { title: { en: 'Statistics for decision-making' }, lessons: 6 },
      { title: { en: 'Three end-to-end projects' }, lessons: 3 },
    ],
    requirements: {
      en: [
        'No programming experience required',
        'Basic arithmetic and a willingness to experiment',
      ],
    },
    audience: {
      en: [
        'Beginners who want a practical route into data science',
        'Professionals who work with spreadsheets and want more power',
        'Students preparing for data-focused roles',
      ],
    },
    description: {
      en: [
        'Real data is messy, and most of a data scientist’s time goes into making it usable. This course is built around that reality. You start with raw files and finish with a clear answer to a real question.',
        'Along the way you learn the Python and pandas skills used daily in industry, the charts that explain a result most clearly, and enough statistics to know when a pattern is real. Three complete projects tie everything together, each with its dataset included.',
      ],
    },
  },
  {
    id: 'genai-prompt-engineering',
    slug: 'generative-ai-prompt-engineering',
    category: 'courses',
    status: 'active',
    title: { en: 'Generative AI & Prompt Engineering for Professionals' },
    subtitle: {
      en: 'Practical prompting techniques for writing, research, analysis and everyday automation, with any modern AI assistant.',
    },
    coverLabel: { en: 'Generative AI & Prompting' },
    facts: { level: 'all', formats: ['pdf', 'epub'], pages: 180, contentLanguage: 'en' },
    options: [{ id: 'standard', label: { en: 'E-book' }, price: 2999 }],
    deliverables: [
      { key: 'pdf', label: { en: 'E-book (PDF)', tr: 'E-kitap (PDF)' }, file: 'genai-prompt-engineering/generative-ai-prompt-engineering.pdf' },
      { key: 'epub', label: { en: 'E-book (EPUB)', tr: 'E-kitap (EPUB)' }, file: 'genai-prompt-engineering/generative-ai-prompt-engineering.epub' },
    ],
    highlights: {
      en: [
        'Understand what large language models are good at, and where they fail',
        'Structure prompts with role, context, task, constraints and output format',
        'Use proven patterns: few-shot examples, step-by-step reasoning, critique-and-revise',
        'Draft, edit and translate professional documents faster',
        'Summarise and analyse long documents and data reliably',
        'Chain prompts into repeatable workflows for recurring tasks',
        'Check AI output for accuracy, bias and confidentiality risks',
      ],
    },
    curriculum: [
      { title: { en: 'How generative AI works, without the hype' }, lessons: 4 },
      { title: { en: 'Anatomy of a great prompt' }, lessons: 5 },
      { title: { en: 'Prompt patterns that work' }, lessons: 6 },
      { title: { en: 'Writing and editing' }, lessons: 4 },
      { title: { en: 'Research, analysis and summarisation' }, lessons: 4 },
      { title: { en: 'Automating repeatable workflows' }, lessons: 4 },
      { title: { en: 'Images and multimodal prompting' }, lessons: 3 },
      { title: { en: 'Using AI responsibly at work' }, lessons: 3 },
    ],
    requirements: {
      en: ['Access to any AI assistant (free tiers are fine)', 'No technical background required'],
    },
    audience: {
      en: [
        'Professionals who want to save hours each week with AI',
        'Managers deciding how their teams should use AI',
        'Writers, marketers, analysts and consultants',
      ],
    },
    description: {
      en: [
        'Getting a mediocre answer from an AI assistant is easy. Getting a reliably good one is a skill. This course teaches that skill with techniques that work across assistants, not tricks tied to one product.',
        'Each chapter pairs a technique with before-and-after examples from real work tasks, so you can apply it the same day.',
      ],
    },
  },
  {
    id: 'flutter-app-development',
    slug: 'app-development-with-flutter',
    category: 'courses',
    status: 'active',
    title: { en: 'App Development with Flutter: From Idea to App Store' },
    subtitle: {
      en: 'Build and publish a real iOS and Android app from a single codebase, covering design, state, APIs, storage, testing and store release.',
    },
    coverLabel: { en: 'App Development with Flutter' },
    facts: { level: 'beginner', formats: ['pdf', 'epub', 'code'], pages: 340, contentLanguage: 'en' },
    options: [{ id: 'standard', label: { en: 'E-book + source code' }, price: 3999 }],
    deliverables: [
      { key: 'pdf', label: { en: 'E-book (PDF)', tr: 'E-kitap (PDF)' }, file: 'flutter-app-development/app-development-with-flutter.pdf' },
      { key: 'epub', label: { en: 'E-book (EPUB)', tr: 'E-kitap (EPUB)' }, file: 'flutter-app-development/app-development-with-flutter.epub' },
      { key: 'source', label: { en: 'Source code (ZIP)', tr: 'Kaynak kod (ZIP)' }, file: 'flutter-app-development/app-development-with-flutter-source.zip' },
    ],
    highlights: {
      en: [
        'Write Dart confidently, from basics to async programming',
        'Compose responsive interfaces from Flutter widgets',
        'Apply consistent theming, typography and dark mode',
        'Navigate between screens and manage app state cleanly',
        'Call REST APIs, handle errors and show loading states',
        'Persist data locally and add user authentication',
        'Write unit and widget tests',
        'Prepare, sign and submit your app to the App Store and Google Play',
      ],
    },
    curriculum: [
      { title: { en: 'Dart essentials' }, lessons: 6 },
      { title: { en: 'Thinking in widgets' }, lessons: 5 },
      { title: { en: 'Layout, theming and design systems' }, lessons: 5 },
      { title: { en: 'Navigation and state management' }, lessons: 6 },
      { title: { en: 'Networking and APIs' }, lessons: 5 },
      { title: { en: 'Local storage and offline support' }, lessons: 4 },
      { title: { en: 'Authentication and back-end services' }, lessons: 4 },
      { title: { en: 'Testing and quality' }, lessons: 4 },
      { title: { en: 'Publishing to the stores' }, lessons: 4 },
    ],
    requirements: {
      en: [
        'Basic programming experience in any language helps but is not required',
        'A Mac is needed only to build and publish the iOS version',
      ],
    },
    audience: {
      en: [
        'Aspiring mobile developers',
        'Web developers adding mobile to their skill set',
        'Founders who want to build their own first version',
      ],
    },
    description: {
      en: [
        'Written by the team that builds mobile products for a living, this course follows the path of one real app from blank project to store listing. Every chapter adds a feature to that app, so you finish with something you could publish.',
        'The complete source code for each stage is included, so you can compare your work or pick up from any chapter.',
      ],
    },
  },
];
