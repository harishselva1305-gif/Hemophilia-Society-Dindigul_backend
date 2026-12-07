import bcrypt from "bcryptjs";
import { PrismaClient, type Prisma } from "@prisma/client";
import { env } from "../src/config/env";

const prisma = new PrismaClient();

async function main() {
  if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 12 || env.ADMIN_PASSWORD.toLowerCase().includes("replace-with")) {
    throw new Error("Set a unique ADMIN_PASSWORD of at least 12 characters in backend/.env before seeding.");
  }

  const [superAdmin, admin] = await Promise.all([
    prisma.role.upsert({ where: { name: "SUPER_ADMIN" }, update: {}, create: { name: "SUPER_ADMIN" } }),
    prisma.role.upsert({ where: { name: "ADMIN" }, update: {}, create: { name: "ADMIN" } }),
  ]);
  void admin;

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  await prisma.user.upsert({
    where: { email: env.ADMIN_EMAIL.toLowerCase() },
    update: { passwordHash, name: env.ADMIN_NAME, roleId: superAdmin.id, isActive: true },
    create: {
      email: env.ADMIN_EMAIL.toLowerCase(),
      passwordHash,
      name: env.ADMIN_NAME,
      roleId: superAdmin.id,
    },
  });

  const types = [
    ["Person with hemophilia", "ஹீமோபிலியா உள்ளவர்", "For people living with hemophilia who want society support.", "ஹீமோபிலியாவுடன் வாழ்பவர்களுக்கான ஆதரவு.", 1],
    ["Family member", "குடும்ப உறுப்பினர்", "For parents, caregivers, and family members.", "பெற்றோர், பராமரிப்பாளர்கள் மற்றும் குடும்பத்தினருக்கானது.", 2],
    ["Volunteer", "தன்னார்வலர்", "For people offering time and skills.", "நேரமும் திறமையும் வழங்க விரும்புவோருக்கானது.", 3],
    ["Well-wisher", "நலன் விரும்பி", "For supporters from the wider community.", "பரந்த சமூக ஆதரவாளர்களுக்கானது.", 4],
    ["Medical professional", "மருத்துவ நிபுணர்", "For clinicians and health workers who collaborate with the society.", "சங்கத்துடன் இணைந்து பணியாற்றும் மருத்துவர்களுக்கானது.", 5],
  ] as const;
  for (const [nameEn, nameTa, descriptionEn, descriptionTa, sortOrder] of types) {
    const existing = await prisma.membershipType.findFirst({ where: { nameEn } });
    if (!existing) {
      await prisma.membershipType.create({ data: { nameEn, nameTa, descriptionEn, descriptionTa, sortOrder } });
    }
  }

  await prisma.adminSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      orgNameEn: "Hemophilia Society Dindigul",
      orgNameTa: "ஹீமோபிலியா சங்கம் திண்டுக்கல்",
      taglineEn: "Together for a Better Life",
      taglineTa: "சிறந்த வாழ்க்கைக்காக ஒன்றிணைவோம்",
      phone: "",
      email: "",
      addressEn: "Dindigul, Tamil Nadu, India. The street address is waiting for confirmation by the society.",
      addressTa: "திண்டுக்கல், தமிழ்நாடு, இந்தியா. தெரு முகவரியை சங்கம் உறுதிசெய்ய வேண்டும்.",
      mapEmbedUrl: "https://maps.google.com/maps?q=Dindigul%2C%20Tamil%20Nadu&z=13&output=embed",
      upiId: "",
      staticQrImageUrl: "",
    },
  });

  const homeExtra = {
    heroTitleEn: "Empowering Lives. Supporting Hope.",
    heroTitleTa: "வாழ்க்கையை வலுப்படுத்துவோம். நம்பிக்கையை ஆதரிப்போம்.",
    heroTextEn:
      "Hemophilia Society Dindigul stands with individuals and families affected by hemophilia, helping them reach care, reliable information, and a community that understands.",
    heroTextTa:
      "ஹீமோபிலியா சங்கம் திண்டுக்கல், ஹீமோபிலியாவால் பாதிக்கப்பட்ட நபர்களுக்கும் குடும்பங்களுக்கும் துணையாக இருக்கிறது. சிகிச்சை, நம்பகமான தகவல் மற்றும் புரிந்துகொள்ளும் சமூகத்தை அணுக உதவுகிறோம்.",
  } satisfies Prisma.InputJsonObject;

  const aboutExtra = {
    historyEn:
      "Hemophilia Society Dindigul brings together people with hemophilia, their families, and local supporters in Dindigul district. Add the founding story here after the society confirms the dates and milestones.",
    historyTa:
      "ஹீமோபிலியா சங்கம் திண்டுக்கல், திண்டுக்கல் மாவட்டத்தில் ஹீமோபிலியா உள்ளவர்களையும் அவர்களின் குடும்பங்களையும் உள்ளூர் ஆதரவாளர்களையும் இணைக்கிறது. தொடக்க ஆண்டு மற்றும் முக்கிய நிகழ்வுகளை சங்கம் உறுதிசெய்த பிறகு இங்கே சேர்க்கவும்.",
    missionEn: "To help people with hemophilia in Dindigul live with dignity, care, and community support.",
    missionTa: "திண்டுக்கல்லில் ஹீமோபிலியா உள்ளவர்கள் கண்ணியத்துடனும் பராமரிப்புடனும் சமூக ஆதரவுடனும் வாழ உதவுவது.",
    visionEn: "A district where every person with hemophilia can reach treatment, information, and opportunity.",
    visionTa: "ஹீமோபிலியா உள்ள ஒவ்வொருவரும் சிகிச்சை, தகவல் மற்றும் வாய்ப்பை அடையும் ஒரு மாவட்டம்.",
    objectivesEn: [
      "Guide families toward appropriate medical care.",
      "Hold awareness programmes and health camps.",
      "Create space for peer support.",
      "Help students seek educational support.",
      "Encourage physiotherapy and day-to-day wellbeing.",
    ],
    objectivesTa: [
      "குடும்பங்களை பொருத்தமான மருத்துவ பராமரிப்புக்கு வழிநடத்துதல்.",
      "விழிப்புணர்வு நிகழ்ச்சிகளும் நலமுகாம்களும் நடத்துதல்.",
      "சக ஆதரவுக்கான இடம் உருவாக்குதல்.",
      "மாணவர்கள் கல்வி உதவியை நாட உதவுதல்.",
      "இயன்முறை சிகிச்சையையும் அன்றாட நலனையும் ஊக்குவித்தல்.",
    ],
    activitiesEn: [
      "Family meetings and counselling referrals.",
      "Community awareness in and around Dindigul.",
      "Sharing verified information about hemophilia care.",
    ],
    activitiesTa: [
      "குடும்ப சந்திப்புகளும் ஆலோசனை வழிகாட்டலும்.",
      "திண்டுக்கல் மற்றும் சுற்றுவட்டார விழிப்புணர்வு.",
      "ஹீமோபிலியா பராமரிப்பு பற்றிய சரிபார்க்கப்பட்ட தகவல் பகிர்வு.",
    ],
    team: [],
  } satisfies Prisma.InputJsonObject;

  await upsertPage(
    "home",
    "Home",
    "முகப்பு",
    homeExtra.heroTextEn,
    homeExtra.heroTextTa,
    homeExtra,
  );
  await upsertPage(
    "about",
    "About us",
    "எங்களைப் பற்றி",
    "Hemophilia Society Dindigul is a community organisation for people affected by hemophilia in Dindigul. This introduction can be edited by the society.",
    "ஹீமோபிலியா சங்கம் திண்டுக்கல், திண்டுக்கல்லில் ஹீமோபிலியாவால் பாதிக்கப்பட்டவர்களுக்கான சமூக அமைப்பு. இந்த அறிமுகத்தை சங்கம் திருத்தலாம்.",
    aboutExtra,
  );
  await upsertPage(
    "contact",
    "Contact",
    "தொடர்பு",
    "Reach the society through the details published here. Phone, email, and the exact office address should be added in admin settings.",
    "இங்கே வெளியிடப்பட்ட விவரங்கள் மூலம் சங்கத்தை அணுகலாம். தொலைபேசி, மின்னஞ்சல் மற்றும் அலுவலக முகவரியை நிர்வாக அமைப்புகளில் சேர்க்கவும்.",
    {},
  );

  const services = [
    ["medical-support", "Medical Support & Guidance", "மருத்துவ ஆதரவு மற்றும் வழிகாட்டுதல்", "Help understanding treatment pathways, factor support questions, and where to seek clinical care. This does not replace a doctor's advice.", "சிகிச்சை வழிகள், காரணி தொடர்பான கேள்விகள் மற்றும் மருத்துவ உதவியை எங்கே நாடுவது என்பதில் வழிகாட்டல். இது மருத்துவர் ஆலோசனைக்கு மாற்றாகாது.", "heart-pulse", 1],
    ["awareness", "Awareness Programs & Health Camps", "விழிப்புணர்வு நிகழ்ச்சிகள் மற்றும் நலமுகாம்கள்", "Programmes that explain hemophilia to families, schools, and the wider public.", "குடும்பங்கள், பள்ளிகள் மற்றும் பொதுமக்களுக்கு ஹீமோபிலியாவை விளக்கும் நிகழ்ச்சிகள்.", "megaphone", 2],
    ["support-groups", "Support Groups & Networking", "ஆதரவு குழுக்கள் மற்றும் தொடர்பு", "A place for families to meet others who understand the condition.", "இந்த நிலையை புரிந்துகொண்டவர்களை குடும்பங்கள் சந்திக்கும் இடம்.", "users", 3],
    ["scholarships", "Scholarships & Educational Support", "கல்வி உதவித்தொகை மற்றும் கல்வி ஆதரவு", "Information and referrals for students who need help continuing their education.", "கல்வியைத் தொடர உதவி தேவைப்படும் மாணவர்களுக்கான தகவலும் வழிகாட்டலும்.", "graduation-cap", 4],
    ["physiotherapy", "Physiotherapy Support", "இயன்முறை சிகிச்சை ஆதரவு", "Encouragement toward physiotherapy and joint care as advised by clinicians.", "மருத்துவர்கள் பரிந்துரைக்கும் இயன்முறை சிகிச்சை மற்றும் மூட்டு பராமரிப்பை நோக்கி ஊக்கம்.", "accessibility", 5],
    ["community-welfare", "Community Welfare Activities", "சமூக நல செயல்பாடுகள்", "Local welfare activities organised with members and volunteers.", "உறுப்பினர்கள் மற்றும் தன்னார்வலர்களுடன் நடைபெறும் உள்ளூர் நல செயல்பாடுகள்.", "hand-heart", 6],
  ] as const;
  for (const [slug, titleEn, titleTa, descriptionEn, descriptionTa, icon, sortOrder] of services) {
    await prisma.service.upsert({
      where: { slug },
      update: { titleEn, titleTa, descriptionEn, descriptionTa, icon, sortOrder, isPublished: true },
      create: { slug, titleEn, titleTa, descriptionEn, descriptionTa, icon, sortOrder, isPublished: true },
    });
  }

  const categories = [
    ["awareness-camps", "Awareness camps", "விழிப்புணர்வு முகாம்கள்", 1],
    ["community-meetings", "Community meetings", "சமூக சந்திப்புகள்", 2],
    ["health-programmes", "Health programmes", "நல நிகழ்ச்சிகள்", 3],
  ] as const;
  for (const [slug, nameEn, nameTa, sortOrder] of categories) {
    await prisma.galleryCategory.upsert({
      where: { slug },
      update: { nameEn, nameTa, sortOrder },
      create: { slug, nameEn, nameTa, sortOrder },
    });
  }

  const upcoming = await prisma.event.findFirst({ where: { titleEn: "Community awareness meeting" } });
  if (!upcoming) {
    await prisma.event.create({
      data: {
        titleEn: "Community awareness meeting",
        titleTa: "சமூக விழிப்புணர்வு சந்திப்பு",
        descriptionEn:
          "A sample listing so the events page can be reviewed. Replace this with a confirmed programme, or unpublish it, before the site is announced.",
        descriptionTa:
          "நிகழ்வு பக்கத்தை சரிபார்க்க வைக்கப்பட்ட மாதிரி பதிவு. தளத்தை அறிவிக்கும் முன் இதை உறுதிசெய்யப்பட்ட நிகழ்வாக மாற்றவும் அல்லது மறைக்கவும்.",
        locationEn: "Dindigul",
        locationTa: "திண்டுக்கல்",
        eventDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 21),
        status: "UPCOMING",
        isPublished: true,
      },
    });
    await prisma.event.create({
      data: {
        titleEn: "Family support circle",
        titleTa: "குடும்ப ஆதரவு வட்டம்",
        descriptionEn:
          "A sample completed gathering. Edit the date, place, and description so they match a real activity.",
        descriptionTa: "மாதிரி நிறைவுற்ற சந்திப்பு. தேதி, இடம் மற்றும் விளக்கத்தை உண்மையான செயல்பாட்டுக்கு ஏற்ப திருத்தவும்.",
        locationEn: "Dindigul",
        locationTa: "திண்டுக்கல்",
        eventDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 40),
        status: "COMPLETED",
        isPublished: true,
      },
    });
  }

  const announcement = await prisma.announcement.findFirst({ where: { titleEn: "Welcome" } });
  if (!announcement) {
    await prisma.announcement.create({
      data: {
        titleEn: "Welcome",
        titleTa: "வரவேற்பு",
        bodyEn: "The society website is ready for local contact details, events, and photographs to be added from the admin panel.",
        bodyTa: "உள்ளூர் தொடர்பு விவரங்கள், நிகழ்வுகள் மற்றும் புகைப்படங்களை நிர்வாக பலகையில் சேர்க்க தளம் தயாராக உள்ளது.",
        isPublished: true,
        publishedAt: new Date(),
      },
    });
  }

  console.log(`Seed complete. Admin: ${env.ADMIN_EMAIL}`);
}

async function upsertPage(
  slug: string,
  titleEn: string,
  titleTa: string,
  bodyEn: string,
  bodyTa: string,
  extra: Prisma.InputJsonObject,
) {
  await prisma.page.upsert({
    where: { slug },
    update: {},
    create: { slug, titleEn, titleTa, bodyEn, bodyTa, extra },
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
