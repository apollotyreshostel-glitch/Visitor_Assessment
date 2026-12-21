import { HostEmployee } from '../models/HostEmployee.js';
import { ApplicationSettings } from '../models/ApplicationSettings.js';

export const DEFAULT_HOST_EMPLOYEES = [
  'Darsi Prasad',
  'Vishnuvardhan Reddy V',
  'Nikku Lavanya',
  'Goli Subrahmanyam',
  'V Manikandan',
  'Sathish K',
  'Keshab Chandra Sahu',
  'Parthiban S',
  'Mosa Prasanna Kumar',
  'L Esverraj',
  'Shanmugapriyan S R',
  'Pandiyarajan S',
  'Mahendran M',
  'Juvvanapudi Papa',
  'Karthick S',
  'Gopal C T',
  'Jadda Keerthi',
  'Vinoth Kumar C',
  'K R Ganesh Kumar',
  'Thavasirajan V',
  'B Akhil Kumar',
  'Vijaya Sarathy N',
  'Akhilesh Kumar T.V.',
  'Srinivasan P',
  'Esnepalli Santhoshi',
  'Prithvi S',
  'Rohithraja S',
  'Sarangarajan R',
  'Ande Sai Trinadh',
  'S Sivasankaran',
  'Manimaran K',
  'Vangapandu Sai Baba',
  'Arunachalam Chinnavedi',
  'Rakesh Pai',
  'Kantipudi V R Nagendra',
  'K T V R B Narayana',
  'Ashok Kumar Madduluri',
  'Bukka Satish Kumar Raja',
  'Dasari Surendra Babu',
  'A Suresh',
  'Riyazuddin Shaik',
  'Chodipalli Lakshmana',
  'Rajeev N',
  'Rupesh .',
  'Veera Ragavan D',
  'Rajalakshmi M K',
  'Balaji Padmanadan',
  'Vimal Raj G',
  'Padamuttumu Sreenivasulu',
  'Abraham John',
  'Bharathkumar S',
  'Boda Anil Kumar',
  'Keerthi Ranjan',
  'Deepak Soman',
  'Srijesh R',
  'Gokulakrishnan N',
  'Prajwal M D',
  'Kannan S',
  'Aluru Dhanushya',
  'Arup Kumar Mohanty',
  'Mohamed Azhardeen S',
  'V Penchal Chendu',
  'Arun Prince Y B',
  'Vishnu Vardhan V',
  'Abdul Shafi A',
  'Alex Prasanth C',
  'C.B. Rajan',
  'Sridhar Jayakrishnan',
  'Vailluru Subramanyam',
  'Kumaran S',
  'Gundala Dushyanth',
  'Maiyalagan Kuppan',
  'Sooraj R',
  'Ajay Jain',
  'Shaik Sohail',
  'Harikrishnan O',
  'Loganathan S',
  'Alghammai SU',
  'Gowthamraj Ramanaraj',
  'Lakshmisetty Srinivas',
  'Vignesh Palani',
  'Nevin Paulson',
  'Sunnapu Vandana',
  'Ganapathi S',
  'Jeeva V',
  'Sridhar M',
  'Natarajan',
  'Muthu Pandi Raja G',
  'Abullais B',
  'Jeeva Babu',
  'Gottam Dharanesh',
  'Sivanathan .',
  'Sathish Kumar S',
  'Pushparaj D',
  'Dudekula Mansoor',
  'Vallinarayanan Samuthiram',
  'Gokula Manjari',
  'Arunpandiyan A',
  'Anjana V.R.',
  'Erakam Kishore',
  'S G Muralidharan',
  'Kokirala Srinivasa Rao',
  'Sushmithaa .',
  'Shaik Nasiha Farheen',
  'T Ganesh Kumar',
  'Vasantham Pavan Kumar',
  'HariPrasad K',
  'Jeyaprakash S',
  'Srikanth .',
  'Sai Rajulu Yalla',
  'Cherukuri Chakradhar Rao',
  'Seshadri .',
  'Sivaprakash A',
  'Sunkesula Mahammad',
  'R Manikandan',
  'S Sushanth Devadiga',
  'V. Venugopal',
  'Kajamoideen M H',
  'Fazalul Haq Kodavandi',
  'Prakash E',
  'Rekhala Madhuri',
  'Muhammed Harsal P K',
  'Vinoth Kumar M',
  'Malli Prasad',
  'Kalaiyazhagan Kannan',
  'Madhu Kandati',
  'Gowtham P',
  'Pradeep N G',
  'Marimuthu Jayaprakash',
  'Kaviyarasu D',
  'Billu Guru Prasad',
  'Billa J D M V Naga Satya Sai Prasadu',
  'Keshaba Chandra Nayak',
  'Shinumon Chacko',
  'I Kashifa Begum',
  'Goli Nagarjuna',
  'Nitish Kumar',
  'Jakkula Vinod Kumar',
  'K Praveen',
  'Edwin Davis Thottan',
  'Sarfaras P',
  'Nagireddi Sanyasi Naidu',
  'Bandi Pradeep Babu',
  'Pilli Rama Prasad',
  'Pullabhotla Sai Anirudha',
  'M Karim Mulla Sahadri',
  'Tiragati Bulli Veeranna',
  'Sulluru Prem Sai',
  'Sabbu Dhanush',
  'Shaik Ghouse Basha',
  'Manchimsetti Soma Sundari',
  'Doddipatla Viswanath',
  'Gandi Teja',
  'Seelam Sai Kishore',
  'Thimmaraju Gari Ranganath',
  'Dikshithula Sai Manish',
  'Deena Ramachandran',
  'Reningi Suneel',
  'Thausif Ahamed Ashraf Ali',
  'Velayutham Ramu',
  'Amuduri Durga Prasad',
  'Dadani Jayaprakash Reddy',
  'Gurubilli Laxmi Naga Sai Rama Karunakar',
  'Kilaparthi Surekha',
  'Malka Sumanth',
  'Mohanraj R',
  'Pilli Sri Charan',
  'V Rajeswari',
  'Shaik Rasheed',
  'Kancharla Surya Prakash',
  'Aravind T M',
  'Dinesh T',
  'Dinesh .',
  'M Revan Kumar',
  'Ayyanar C',
  'Jeyakumar V',
  'Boopathi Raja Krishnasamy',
  'Kothandan  Rajendiran',
  'Dhineshkumar P',
  'Azhagiya Manavalan',
  'N Pradeepkumar',
  'A. Muthuraman',
  'S.Dani Victor',
  'Venugopal P.V.',
  'Anand Sathyamoorthy',
  'Titu Jena',
  'V. Saravanan',
  'Elavarasan J',
  'A.Muthu kumar',
  'Vimalraj K',
  'Purushoth K.',
  'Vijaykumar Dubey',
  'Sitaramam Kavikondala',
  'Sajesh A.',
  'Shine Chacko',
  'Gokul G',
  'Kalson KA',
  'Ganesh B',
  'Sureshkumar P',
  'N Kalimuthu',
  'K Veeramanikandan',
  'RJ Aneesh',
  'K. Shakinsha',
  'S Rajkumar',
  'Dhinakaran Y',
  'Ayyanar B',
  'Lajjaram Singh',
  'Siva Sankar S',
  'Thiyagarajan E',
  'Kesavan A',
  'Nantha Kumar K',
  'Sheik Imran S',
  'Parthiban M',
  'Yusuf S Sait',
  'Vijayagandhi B',
  'Dhanasekar R',
  'Sathiyaraj D',
  'Sornashunmuganathan R',
  'Dheeraj P',
  'Badireddi Sravan Kumar',
  'Rajendra Reddy P',
  'Perumal Loganathan',
  'Raghunath S K',
  'Alagappan Balaji',
  'Kishore Kumar D',
  'Narendra Babu Chaganti',
  'K K Nandhakumar',
  'Hari Krishnaswamy K V'
];

let seedPromise = null;

/**
 * Seeds the 230 default Apollo Tyres Whom to Meet employee names once when uninitialized
 * (idempotent & concurrency-safe via normalizedName upsert).
 * Never duplicates records and preserves admin edits/deletions after initialization.
 */
export async function ensureDefaultHostEmployees({ force = false } = {}) {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      if (!force) {
        const existingCount = await HostEmployee.estimatedDocumentCount();
        if (existingCount > 0) {
          return { seeded: false, existingCount };
        }
        const settings = await ApplicationSettings.findOne({ key: 'global' })
          .select('hostEmployeesInitialized')
          .lean();
        if (settings?.hostEmployeesInitialized) {
          return { seeded: false, alreadyInitialized: true };
        }
      }

      const ops = DEFAULT_HOST_EMPLOYEES.map((empName, index) => {
        const trimmed = empName.trim();
        const normalizedName = trimmed.toLowerCase();
        return {
          updateOne: {
            filter: { normalizedName },
            update: {
              $setOnInsert: {
                name: trimmed,
                normalizedName,
                isActive: true,
                isDefault: true,
                sortOrder: index + 1
              }
            },
            upsert: true
          }
        };
      });

      const result = await HostEmployee.bulkWrite(ops, { ordered: false });
      await ApplicationSettings.findOneAndUpdate(
        { key: 'global' },
        { $set: { hostEmployeesInitialized: true } },
        { upsert: true }
      );
      return {
        seeded: true,
        insertedCount: result.upsertedCount || 0
      };
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}
