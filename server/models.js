import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, default: '', trim: true, index: true },
    passwordHash: { type: String, default: '' },
    authProvider: { type: String, enum: ['email', 'kakao', 'google'], default: 'email' },
    providerId: { type: String, default: '', index: true },
    role: { type: String, enum: ['user', 'supervisor'], default: 'user' },
  },
  { timestamps: true },
)

userSchema.index({ authProvider: 1, providerId: 1 }, { unique: true, partialFilterExpression: { providerId: { $type: 'string', $ne: '' } } })

const tripSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tripId: { type: String, required: true },
    title: { type: String, default: '새로운 여행' },
    destination: { type: String, default: '' },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    adults: { type: Number, default: 2 },
    children: { type: Number, default: 0 },
    infants: { type: Number, default: 0 },
    privateInfo: {
      type: new mongoose.Schema(
        {
          passportName: { type: String, default: '' },
          passportNo: { type: String, default: '' },
          passportExpiry: { type: String, default: '' },
          birthDate: { type: String, default: '' },
          nationality: { type: String, default: '' },
          emergencyContact: { type: String, default: '' },
          travelers: { type: Array, default: [] },
        },
        { _id: false },
      ),
      default: () => ({}),
    },
    items: { type: Array, default: [] },
    savedByUser: { type: Boolean },
    publishedSampleId: { type: String, default: '' },
    shareId: { type: String, default: '', index: true },
    coverPhotoId: { type: String, default: '' },
    notes: { type: String, default: '' },
    setupTransport: { type: String, default: '' },
    flightFare: {
      type: new mongoose.Schema(
        {
          budget: { type: Number, default: 0 },
          purchase1: { type: Number, default: 0 },
          purchase2: { type: Number, default: 0 },
          purchase3: { type: Number, default: 0 },
        },
        { _id: false },
      ),
      default: undefined,
    },
    market: { type: String, enum: ['kr', 'cn'], default: 'cn', index: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

tripSchema.index({ ownerId: 1, tripId: 1 }, { unique: true })

const flightSnapSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    date: { type: String, required: true },
    sourceDate: { type: String, required: true },
    live: { type: Boolean, default: false },
    flights: { type: Array, default: [] },
    fetchedAt: { type: Date, default: Date.now },
    expireAt: { type: Date, required: true },
  },
  { timestamps: false },
)
flightSnapSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 })

const sampleSchema = new mongoose.Schema(
  {
    sampleId: { type: String, required: true, unique: true },
    sort: { type: Number, default: 99 },
    nights: { type: Number, required: true },
    place: { type: String, required: true },
    title: { type: String, required: true },
    destination: { type: String, default: '' },
    trip: { type: Object, required: true },
    ownerId: { type: String, default: '', index: true },
    ownerName: { type: String, default: '' },
    sourceTripId: { type: String, default: '' },
    market: { type: String, enum: ['kr', 'cn'], default: 'cn', index: true },
    region: { type: String, default: '' },
  },
  { timestamps: true },
)

const gallerySchema = new mongoose.Schema(
  {
    photoId: { type: String, required: true, unique: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    ownerName: { type: String, default: '' },
    title: { type: String, required: true, trim: true },
    src: { type: String, required: true },
    city: { type: String, default: 'dalian', trim: true, index: true },
    category: { type: String, default: 'sight', trim: true, index: true },
    sightType: { type: String, default: '', trim: true },
    catalog: { type: Boolean, default: false },
    at: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

const boardSchema = new mongoose.Schema(
  {
    postId: { type: String, required: true, unique: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    at: { type: Date, default: Date.now },
    comments: {
      type: [
        {
          commentId: { type: String, required: true },
          ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
          name: { type: String, required: true, trim: true },
          body: { type: String, required: true, trim: true },
          at: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
)

const travelInfoSchema = new mongoose.Schema(
  {
    infoId: { type: String, required: true, unique: true },
    place: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    photoId: { type: String, default: '', trim: true },
    src: { type: String, default: '' },
    sort: { type: Number, default: 80 },
    catalog: { type: Boolean, default: false },
    market: { type: String, enum: ['kr', 'cn'], default: 'cn', index: true },
    spotCount: { type: Number },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    ownerName: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

const inquirySchema = new mongoose.Schema(
  {
    inquiryId: { type: String, required: true, unique: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    at: { type: Date, default: Date.now },
    reply: { type: String, default: '' },
    replyAt: { type: Date },
  },
  { timestamps: true },
)

export const User = mongoose.models.User || mongoose.model('User', userSchema)
export const Trip = mongoose.models.Trip || mongoose.model('Trip', tripSchema)

const tripBackupSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    backupId: { type: String, required: true },
    sourceTripId: { type: String, default: '' },
    title: { type: String, default: '' },
    snapshot: { type: Object, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
)

tripBackupSchema.index({ ownerId: 1, backupId: 1 }, { unique: true })

export const TripBackup = mongoose.models.TripBackup || mongoose.model('TripBackup', tripBackupSchema)
export const FlightSnap = mongoose.models.FlightSnap || mongoose.model('FlightSnap', flightSnapSchema)
export const Sample = mongoose.models.Sample || mongoose.model('Sample', sampleSchema)
export const GalleryPhoto = mongoose.models.GalleryPhoto || mongoose.model('GalleryPhoto', gallerySchema)

/** 카탈로그 사진 삭제 기록 — seedGallery가 다시 넣지 않도록 */
const galleryCatalogRemovalSchema = new mongoose.Schema(
  {
    photoId: { type: String, required: true, unique: true },
    at: { type: Date, default: Date.now },
  },
  { versionKey: false },
)
export const GalleryCatalogRemoval =
  mongoose.models.GalleryCatalogRemoval ||
  mongoose.model('GalleryCatalogRemoval', galleryCatalogRemovalSchema)

/** 카탈로그 여행 정보·관광지 삭제 기록 — seedTravelInfo가 다시 넣지 않도록 */
const travelCatalogRemovalSchema = new mongoose.Schema(
  {
    kind: { type: String, required: true, enum: ['info', 'spot'] },
    catalogId: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { versionKey: false },
)
travelCatalogRemovalSchema.index({ kind: 1, catalogId: 1 }, { unique: true })
export const TravelCatalogRemoval =
  mongoose.models.TravelCatalogRemoval ||
  mongoose.model('TravelCatalogRemoval', travelCatalogRemovalSchema)

export const BoardPost = mongoose.models.BoardPost || mongoose.model('BoardPost', boardSchema)
export const Inquiry = mongoose.models.Inquiry || mongoose.model('Inquiry', inquirySchema)
export const TravelInfo = mongoose.models.TravelInfo || mongoose.model('TravelInfo', travelInfoSchema)

const travelSpotSchema = new mongoose.Schema(
  {
    spotId: { type: String, required: true, unique: true },
    cityId: { type: String, required: true, index: true },
    cityIds: { type: [String], default: [] },
    name: { type: String, required: true, trim: true },
    nameZh: { type: String, default: '', trim: true },
    addressZh: { type: String, default: '', trim: true },
    body: { type: String, required: true, trim: true },
    tip: { type: String, default: '', trim: true },
    subwayLine: { type: String, default: '', trim: true },
    subwayStation: { type: String, default: '', trim: true },
    subwayRegion: { type: String, default: '', trim: true },
    subwayExit: { type: String, default: '', trim: true },
    walkMin: { type: Number, default: null },
    photoId: { type: String, default: '', trim: true },
    src: { type: String, default: '' },
    sort: { type: Number, default: 80 },
    catalog: { type: Boolean, default: false },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    ownerName: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

export const TravelSpot = mongoose.models.TravelSpot || mongoose.model('TravelSpot', travelSpotSchema)

const taxonomySchema = new mongoose.Schema(
  {
    market: { type: String, enum: ['kr', 'cn'], default: 'cn', required: true, index: true },
    kind: { type: String, enum: ['city', 'category', 'sightType', 'foodType'], required: true, index: true },
    slug: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    labelZh: { type: String, default: '', trim: true },
    sort: { type: Number, default: 99 },
  },
  { timestamps: true },
)
taxonomySchema.index({ market: 1, kind: 1, slug: 1 }, { unique: true })

export const TaxonomyOption =
  mongoose.models.TaxonomyOption || mongoose.model('TaxonomyOption', taxonomySchema)

const tourBusStopSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    place: { type: String, required: true },
    hint: { type: String, default: '' },
    times: { type: [String], default: [] },
  },
  { _id: false },
)

const tourBusCourseSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    type: { type: String, enum: ['loop', 'package', 'themed'], default: 'loop' },
    operator: { type: String, default: '' },
    departPlace: { type: String, required: true },
    routeSummary: { type: String, default: '' },
    intervalMin: { type: Number },
    durationMin: { type: Number },
    closedDays: { type: [String], default: [] },
    closedNote: { type: String, default: '' },
    note: { type: String, default: '' },
    fareAdult: { type: Number },
    fareChild: { type: Number },
    times: { type: [String], default: [] },
    stops: { type: [tourBusStopSchema], default: [] },
    bookingUrl: { type: String, default: '' },
  },
  { _id: false },
)

const tourBusCitySchema = new mongoose.Schema(
  {
    city: { type: String, required: true, unique: true, trim: true, index: true },
    cityLabel: { type: String, required: true, trim: true },
    disclaimer: { type: String, default: '' },
    sourceUrl: { type: String, default: '' },
    validUntil: { type: String, default: '' },
    courses: { type: [tourBusCourseSchema], default: [] },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

export const TourBusCity =
  mongoose.models.TourBusCity || mongoose.model('TourBusCity', tourBusCitySchema)

const visitSchema = new mongoose.Schema(
  {
    view: { type: String, required: true, trim: true, index: true },
    market: { type: String, enum: ['kr', 'cn', ''], default: '', index: true },
    path: { type: String, default: '', trim: true },
    visitorId: { type: String, default: '', trim: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    role: { type: String, enum: ['guest', 'user', 'supervisor', ''], default: '' },
    day: { type: String, required: true, index: true },
  },
  { timestamps: true },
)

visitSchema.index({ day: 1, userId: 1 })
visitSchema.index({ createdAt: -1 })

export const Visit = mongoose.models.Visit || mongoose.model('Visit', visitSchema)

const userSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    startedAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
    ip: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
  },
  { timestamps: true },
)

userSessionSchema.index({ userId: 1, startedAt: -1 })

export const UserSession = mongoose.models.UserSession || mongoose.model('UserSession', userSessionSchema)
