import mongoose from 'mongoose';

const declarationItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
    required: { type: Boolean, default: true },
    active: { type: Boolean, default: true }
  },
  { _id: false }
);

const applicationSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'global' },
    appearance: {
      primaryColor: { type: String, default: '#7C3AED' },
      secondaryColor: { type: String, default: '#5B21B6' },
      accentColor: { type: String, default: '#8B5CF6' },
      sidebarBg: { type: String, default: '#3B0F63' },
      sidebarTextColor: { type: String, default: '#EDE6FA' },
      buttonPrimaryBg: { type: String, default: '#7C3AED' },
      buttonPrimaryText: { type: String, default: '#FFFFFF' },
      appBackground: { type: String, default: '#FBFAFD' },
      themeMode: { type: String, enum: ['light', 'dark'], default: 'light' },
      logoUrl: { type: String, default: '' },
      faviconUrl: { type: String, default: '' }
    },
    content: {
      appTitle: { type: String, default: 'Apollo Tyres Visitor Assessment' },
      dashboardHeading: { type: String, default: 'Visitor Safety & Assessment Overview' },
      loginTitle: { type: String, default: 'Apollo Tyres Corporate Portal' },
      loginSubtitle: {
        type: String,
        default: 'Sign in with your authorized corporate account'
      },
      visitorRegistrationHeading: {
        type: String,
        default: 'Apollo Tyres Visitor Registration & Safety Assessment'
      },
      instructionMessage: {
        type: String,
        default: 'Please complete all five steps carefully before entering the premises.'
      },
      footerText: {
        type: String,
        default: 'Apollo Tyres Ltd. — Visitor Safety & Compliance Portal'
      },
      announcementBanner: { type: String, default: '' },
      buAreas: {
        type: [String],
        default: [
          'Plant Operations',
          'Manufacturing',
          'Engineering & Maintenance',
          'Quality Assurance',
          'Warehouse & Logistics',
          'Corporate & Admin'
        ]
      },
      healthDeclarations: { type: [declarationItemSchema], default: [] },
      declarationAcknowledgementText: {
        type: String,
        default:
          'I confirm that the above responses are accurate and agree to comply with all Apollo Tyres safety guidelines.'
      }
    },
    qrConfig: {
      registrationPath: { type: String, default: '/visitor/register' },
      customPublicBaseUrl: { type: String, default: '' },
      isActive: { type: Boolean, default: true },
      updatedAt: { type: Date, default: Date.now },
      updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
    },
    validityConfig: {
      durationValue: { type: Number, default: null },
      durationUnit: { type: String, enum: ['hours', 'days'], default: 'days' },
      ruleMode: {
        type: String,
        enum: ['from_visit_time', 'end_of_expiry_day'],
        default: 'from_visit_time'
      },
      isConfigured: { type: Boolean, default: false }
    },
    visitAreasInitialized: { type: Boolean, default: false },
    hostEmployeesInitialized: { type: Boolean, default: false },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

export const ApplicationSettings = mongoose.model(
  'ApplicationSettings',
  applicationSettingsSchema
);
