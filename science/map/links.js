// Each eight-digit identifier is derived from a source URL in ../archive.js.
const topicsByField = {
  "Physics": {
    "Superconductivity": [
      "bcd8987e",
      "5f1344f5",
      "5b450dce"
    ],
    "Particle collisions": [
      "59ac2514",
      "b36a39a5",
      "b533dab2",
      "900ca478",
      "a9a2c415",
      "ba4d2a7b"
    ],
    "Fundamental physics": [
      "7f01a48c",
      "8732fe06",
      "ec862d4e",
      "428cb2bf",
      "d1a8c20c",
      "17f9ddd0"
    ],
    "Quantum matter": [
      "9a5ca8b7",
      "cd0f0d6d",
      "1a0c3ccc",
      "176f7656",
      "8e29afc5",
      "a9d011e2",
      "bd513692",
      "d20b8e94"
    ],
    "Computing with waves": [
      "9b31efca",
      "c0d6004e",
      "51cd9940",
      "694f69d9",
      "2c228b66"
    ],
    "Light & imaging": [
      "fc084e99",
      "2a7b277b",
      "0575ae6c",
      "d4af72fa",
      "cb2e56ce"
    ],
    "Complex systems": [
      "dd17cae3",
      "9023a58f",
      "0d7464b5",
      "0882db37",
      "c139dea8"
    ]
  },
  "Materials science": {
    "Superconductors": [
      "92c55bba",
      "114c2e14"
    ],
    "Crystal discovery": [
      "135e40d0",
      "afa6883f",
      "befad1b4",
      "be34debf",
      "47fdbdef",
      "3f3d389c",
      "2cc72949"
    ],
    "Metals & alloys": [
      "2b14658e",
      "7e963277",
      "c5e12e79",
      "0ab40a63",
      "7046fa51",
      "56cc94a6",
      "9dc9360a"
    ],
    "Imaging materials": [
      "1f972075",
      "4a57bff1",
      "94581207",
      "18060a65"
    ],
    "Recycling & reuse": [
      "12206048",
      "500cad96",
      "c941f49a"
    ],
    "Electronic materials": [
      "547c2a8d",
      "0ee28694",
      "69d65f43",
      "bf1cadc5",
      "d6a61ce6",
      "b1398c84"
    ],
    "Heat & light": [
      "3fc723c7",
      "e72926c7",
      "d839e754"
    ]
  },
  "Energy": {
    "Solar power": [
      "c0a82d83",
      "96a3964f",
      "9d543a0b",
      "1a3d5137"
    ],
    "Battery life": [
      "e11a9dd5",
      "cb2dcca9"
    ],
    "Storage materials": [
      "e3cdd273",
      "8d5bd918",
      "e0f94961",
      "0bf771d9"
    ],
    "Power management": [
      "71fc1b5d",
      "8761a70f"
    ]
  },
  "Chemistry": {
    "Food & aromas": [
      "4af5484b",
      "de0278ea"
    ],
    "Catalysts": [
      "d8508d6b",
      "9eb50a42",
      "358ed942"
    ],
    "Chemical reactions": [
      "f914b3d0",
      "34a9a456",
      "b0092807",
      "2ea0039f"
    ],
    "Chemical fingerprints": [
      "7348753e",
      "297094ae",
      "b6055b86",
      "fbee943c",
      "5f0ed69c"
    ],
    "Molecular structure": [
      "687c65a6",
      "2a02efbe",
      "9e4bf64a",
      "b8a6f186",
      "79cf74bd"
    ]
  },
  "Earth & climate": {
    "Weather forecasting": [
      "52686b1c",
      "02bfaa48",
      "b1de412f",
      "ec475a25",
      "25f1fbb4",
      "89ec40a1",
      "e8d7be6d"
    ],
    "Storms & wildfires": [
      "34171564",
      "49667876",
      "32166b04",
      "c382323b",
      "b864486f",
      "608a540e",
      "d6123e68",
      "11416b17",
      "2eb99b8b"
    ],
    "Oceans & ice": [
      "b7013952",
      "7e9b7106",
      "5dbd9814",
      "8c51e5a5",
      "18a9fee0",
      "f43a14fa"
    ],
    "Geological hazards": [
      "118728ac",
      "58b227bd",
      "48ef837b",
      "61702707",
      "47508ec0",
      "67b7de77"
    ],
    "Water & soil": [
      "a5ad67d0",
      "175567fa",
      "bf9b1681",
      "46b45b6c",
      "15244716",
      "c3e219ae"
    ],
    "Land cover & leaves": [
      "f7b49e9a",
      "9e331ce5",
      "154b940b",
      "2d18f3bc"
    ],
    "Air pollution": [
      "86db857e",
      "f90034be",
      "cd642284"
    ]
  },
  "Biology": {
    "Cell biology": [
      "d425fbc2",
      "03311c4a",
      "818ee1ef",
      "122803f3",
      "637c3094"
    ],
    "Behaviour & learning": [
      "9e4f4ac5",
      "3113baa2",
      "e2efc98a",
      "12ec4be7",
      "95157390"
    ],
    "Identifying species": [
      "9cfef142",
      "f55da392"
    ],
    "Plants & ecosystems": [
      "f028bc44",
      "d2878680",
      "be8e0211",
      "8eb51999",
      "b9054eb7"
    ],
    "Fossils & human history": [
      "9badbe91",
      "b13f5fcb",
      "39c68195",
      "43407edc",
      "f47fdc46"
    ]
  },
  "Astronomy": {
    "Solar System": [
      "b0965c67",
      "8fd66c1d",
      "5e6ff586",
      "9f103cf5",
      "6c701cac",
      "746d4a75"
    ],
    "Stars & exoplanets": [
      "ec342a0e",
      "5f980112",
      "3da31a9c"
    ],
    "Mergers & black holes": [
      "74ab05fe",
      "78bde53f",
      "135e1d3f"
    ],
    "Galaxies": [
      "4a2d26b8",
      "de36e961",
      "78944a40",
      "d8997e0d",
      "99f83763"
    ],
    "Dark matter & lensing": [
      "089dfffa",
      "38940d59",
      "e76f60a6",
      "b6782359"
    ]
  },
  "Neuroscience": {
    "Brain development": [
      "70d4a8c0",
      "0e384d40"
    ],
    "Brain cells": [
      "731f22cf",
      "a07ff2ac"
    ],
    "Brain interfaces": [
      "2d4189ca",
      "3d81b3b6"
    ],
    "Reading brain signals": [
      "33b8d02d",
      "d2612a5c",
      "1369bbba"
    ]
  },
  "Engineering & robotics": {
    "Robots in motion": [
      "cf061744",
      "0a0139ce",
      "3d8dd28c",
      "1c9227f0",
      "3e23582a"
    ],
    "Transport & flight": [
      "1d8fadda",
      "e402f685",
      "67cfde1c",
      "9e4dfb6a"
    ],
    "Automated labs": [
      "6a336916",
      "1bc3108b",
      "3f1d2ddc"
    ],
    "Sensors & wearables": [
      "a6e0d3c8",
      "40e1b3f0",
      "1ed1290b",
      "306c0947",
      "6fa05d84",
      "3e31cfa4",
      "e0661b7b",
      "0898523a",
      "c66155b4",
      "3c31a06d"
    ],
    "Machine vision": [
      "88045ee2",
      "abac1f35",
      "6c15f8b7",
      "59807854"
    ],
    "Roads & power lines": [
      "3919972f",
      "107f4180",
      "63ef5622"
    ],
    "Physical computing": [
      "6b8537af",
      "59e30991"
    ]
  },
  "Computer science": {
    "Language models": [
      "43721f90",
      "bc0507e7",
      "1416272c",
      "1574a3e0",
      "d99bd7ce"
    ],
    "Planning & strategy": [
      "68752f54",
      "b6b00879",
      "509b876c"
    ],
    "Computing hardware": [
      "98bca0dd",
      "b60b239c",
      "52d0ec04",
      "5bb0ed26"
    ],
    "Models under test": [
      "6c698764",
      "980d5078",
      "61a77fac",
      "59b66600"
    ],
    "Learning & memory": [
      "f5c5612e",
      "221464c7"
    ]
  },
  "Maths": {
    "Geometry & packing": [
      "bf19a091",
      "ba54a2eb",
      "15188bba",
      "9eeb15f3",
      "b5cbdd63",
      "1c9d68f0",
      "a6adf93c",
      "48a5a627"
    ],
    "Knots & surfaces": [
      "cd8556f4",
      "7bda893b",
      "b817e4f3",
      "4a4a742c",
      "e810af7b",
      "19817988"
    ],
    "Fluids & waves": [
      "4b1023ef",
      "3d943c39",
      "5c08c87a",
      "922a24ad"
    ],
    "Graphs & patterns": [
      "fc2b48a9",
      "17d34a6d",
      "dc80ca1f",
      "1d70976b",
      "a17906d0",
      "c4e71eaf"
    ],
    "Computer proofs": [
      "2d98cd3f",
      "47d28b98",
      "972f720f",
      "ee31c75e"
    ],
    "Number theory": [
      "74185def",
      "8428e6f1",
      "94a8f949"
    ],
    "Learning algorithms": [
      "c7aa84b4",
      "9d7ef82e",
      "c6d17066",
      "48626733",
      "a28f454f",
      "5a543ea3",
      "db6dd1b6"
    ]
  },
  "Medicine": {
    "Cancer detection": [
      "81e182f3",
      "cbd2b829",
      "6b3a4c23",
      "c41d7392",
      "ffdaba92",
      "759b0a0a"
    ],
    "Tumours & treatment": [
      "f5e12897",
      "d57455b0",
      "86332635",
      "0cb9e14c"
    ],
    "Heart & circulation": [
      "1601fb93",
      "e0311e1a",
      "38013207",
      "83a06c3d",
      "d512a12f",
      "d3255fa8"
    ],
    "Neurology": [
      "c1da9020",
      "bb6a660e",
      "87e66185",
      "863f8849"
    ],
    "Mental health": [
      "975c8cfa",
      "936fe21f",
      "85849b89",
      "a24d4cec"
    ],
    "Tests & scans": [
      "1f01ed8e",
      "8641cdd8"
    ],
    "Treatments & prevention": [
      "dd4a6fca",
      "0c64b6bb",
      "cc591c47",
      "8dde13c7",
      "34f81880"
    ]
  }
};
const comparisons = [
  ["92c55bba","bcd8987e","One crystal lost resistance at 2.98 K, while a compressed hydrogen mixture reached zero resistance at −11°C."],
  ["114c2e14","bcd8987e","The hydrogen mixture needs crushing pressure, while the 22 candidates are predicted to superconduct at ordinary pressure."],
  ["5f1344f5","bcd8987e","Pressure tuned one superconductor, while a tiny twist between sheets of graphene tuned the other."],
  ["114c2e14","92c55bba","The measured transition at 2.98 K shows the kind of laboratory check the 22 predicted superconductors still need."],
  ["b8a6f186","92c55bba","The superconductor search used clues about how atoms take up electrons, one way to compare elements in a crystal."],
  ["1a0c3ccc","5f1344f5","How two layers line up shapes both superconductivity in twisted graphene and the magnetic pattern induced by a neighbouring magnet."],
  ["69d65f43","5f1344f5","One team rotated two thin sheets to change conduction, while the other simulated sliding them sideways to control current."],
  ["5f1344f5","3f1d2ddc","Both systems used feedback from previous attempts to make a material with a precise atomic arrangement."],
  ["5b450dce","e0661b7b","Both separate lookalike signals in superconductors, one using electrical peaks and the other using light from a diamond sensor."],
  ["5b450dce","a9d011e2","Both searches let a model group measurements by pattern before interpreting the underlying quantum behaviour."],
  ["3fc723c7","9a5ca8b7","Both trace heat to atomic vibrations, inside a solid in one study and across a boundary in the other."],
  ["547c2a8d","1a0c3ccc","Both studies look for magnetic order that a simple average across the whole material could hide."],
  ["7f01a48c","089dfffa","One team looked for dark matter through a recoil in xenon, the other through patterns of stars in simulated galaxies."],
  ["7f01a48c","ec862d4e","A nuclear clock and a tank of xenon offer different ways to test ideas about dark matter."],
  ["b36a39a5","980d5078","Particle detectors and sports sensors both face a flood of events that need filtering before detailed review."],
  ["fc084e99","900ca478","Both models learnt from simulated signals, then picked out features in real measurements."],
  ["cd0f0d6d","db6dd1b6","One study speeds up quantum state preparation in simulations, the other turns a learning problem into state preparation."],
  ["9b31efca","52d0ec04","Both put light to work in neural networks, speeding up a calculation in one case and simplifying training in the other."],
  ["98bca0dd","c0d6004e","Both ask how to train a neural network when a real chip behaves differently from its idealised model."],
  ["88045ee2","51cd9940","Both use optical hardware to classify what they see, from hand gestures to the material of a surface."],
  ["694f69d9","5bb0ed26","Turning signals into digital numbers costs energy, a problem tackled with light in one study and magnetic memory in the other."],
  ["e402f685","dd17cae3","The wind tunnel experiment controlled turbulent air behind a car, the kind of flow near surfaces that challenges simulations."],
  ["c7aa84b4","0d7464b5","Both reconstruct a fuller picture of a changing system from a small fraction of its measurements."],
  ["48626733","c139dea8","Both investigate why a neural network develops particular internal patterns as it learns."],
  ["4a57bff1","2a7b277b","Both recover structural detail from faint electron microscope signals to limit damage to the sample."],
  ["bd513692","5f0ed69c","Tracking how charge shifts between atoms helped models reproduce both molten salt structure and infrared spectra."],
  ["69d65f43","d20b8e94","Both simulate how the atomic arrangement of a crystal can steer electric charge along a particular path."],
  ["bf1cadc5","56cc94a6","One team searched for alternatives to aluminium wire, while the other measured how much conductivity stronger copper wire retained."],
  ["306c0947","d6a61ce6","One study stretched a network of silver wires, the other tested silk conductors that bend with a joint."],
  ["1f972075","b1398c84","One study modelled charge flow in a memory device, while the other mapped how elements are distributed inside switching devices."],
  ["7348753e","18060a65","Both use several bands of light to investigate fragile artworks, identifying pigments or measuring damage to paper."],
  ["b0965c67","18060a65","Light offers clues to what covers a surface, from pigments on a painting to ices beyond Neptune."],
  ["500cad96","94581207","Both read X-ray patterns, looking for crystal symmetry in one case and traces of asbestos in the other."],
  ["be8e0211","be34debf","Both teams turned information scattered through thousands of papers into searchable records of crystals or ecological relationships."],
  ["135e40d0","1416272c","Energy calculations helped one model search for crystals, while a separate test showed how easily models miss atomic geometry."],
  ["3f3d389c","2cc72949","One study checked whether a crystal design was original before making it, while the other measured how often generators repeat familiar structures."],
  ["96a3964f","3f1d2ddc","Both teams automated crystal growth experiments to find conditions that control crystal size or structure."],
  ["9d543a0b","1a3d5137","One team tested how long a coated perovskite cell lasted under heat, the other measured a perovskite–silicon panel on the road."],
  ["02bfaa48","1a3d5137","Panel efficiency tells you how much incoming light becomes electricity, while a cloud forecast helps estimate how much light will arrive."],
  ["c0a82d83","e72926c7","Both models chose layer thicknesses to control how a device uses incoming light."],
  ["8d5bd918","cb2dcca9","One team measured how much charge a battery held after 600 cycles, the other predicted capacity loss from the first few cycles."],
  ["8d5bd918","687c65a6","Both ask how ions travel through a material, following lithium through solids and protons through a thick liquid."],
  ["e0f94961","94581207","One model predicts X-ray patterns from changing crystal structures, while the other works backwards from the patterns to crystal symmetry."],
  ["d8508d6b","0bf771d9","One study tested how long a battery with a new catalyst lasted, while the other tracked individual catalyst particles as they aged."],
  ["0bf771d9","358ed942","Both teams screened metal combinations by computer and tested a promising catalyst in the lab."],
  ["e11a9dd5","8761a70f","Both track wear in equipment whose lifetime depends on how it is charged or run."],
  ["e3cdd273","b8a6f186","Both studies tested how much a model could predict from a chemical formula alone."],
  ["71fc1b5d","63ef5622","One study tackles overloaded power lines, the other predicts the noise and interference from different cable arrangements."],
  ["de0278ea","59b66600","Both estimate what is inside fruit from reflected light, measuring vitamin C in kiwi or sweetness in citrus."],
  ["4af5484b","6fa05d84","One study measured how little of an aroma people can smell, the other used gas sensors to distinguish ripening methods."],
  ["34a9a456","6a336916","Both lab robots practised in a simulation before running real experiments."],
  ["2ea0039f","d20b8e94","Both track how electrons respond as atoms move, in a molecule exposed to light or a crystal of titanium dioxide."],
  ["0ee28694","9e4bf64a","Both rearrange boron atoms, producing an unusual bond with oxygen in one case and a highly conductive pure crystal in the other."],
  ["fbee943c","5f0ed69c","Both predict a molecule’s experimental fingerprint, using infrared absorption in one case and broken fragments in the other."],
  ["f028bc44","2d18f3bc","One team estimated leaf area from an olive leaf’s length and width, the other mapped leaf area per gram worldwide."],
  ["f028bc44","154b940b","Satellites tracked when the Amazon shed leaves, while two simple measurements let researchers follow a single olive leaf as it grew."],
  ["154b940b","b9054eb7","A green canopy can hide when leaves fall, just as a patch of green on a map can hide how many species grow there."],
  ["9e331ce5","8eb51999","One map distinguishes plantations from natural forests, the other estimates which species live where."],
  ["118728ac","f7b49e9a","Satellite images tracked where one city grew and radar revealed where the ground sank in another."],
  ["58b227bd","f7b49e9a","The Sichuan study mapped where development overlaps with hazards, while the Dodoma study tracked how development spread."],
  ["118728ac","107f4180","One team mapped sinking land across a city, the other simulated how a leak and rain can undermine a road."],
  ["f7b49e9a","46b45b6c","Satellite records traced expanding farmland in Egypt and expanding urban land in Tanzania."],
  ["e402f685","bf9b1681","Wind tunnels let one team test how to keep soil in place and another measure how moving panels cut drag on a car."],
  ["175567fa","5e6ff586","Hydrogen reacting with iron oxides links a lab test of early Earth to a search for water-forming minerals on the Moon."],
  ["b1de412f","18a9fee0","The tropical Pacific held clues to both East Asian winters and temperatures below the Indian Ocean’s surface."],
  ["608a540e","18a9fee0","Longer forecasts drew on a wider stretch of ocean in both studies, one tracking heat and the other typhoon strength."],
  ["b7013952","49667876","Both teams used broad climate patterns to reconstruct local detail, from sea temperatures to hurricane winds."],
  ["52686b1c","b864486f","A realistic forecast can still miss a storm’s rainfall, making visual realism and local accuracy separate tests."],
  ["ec475a25","d6123e68","Both teams used past errors to correct forecasts, from global weather weeks ahead to local winds that fan fires."],
  ["d6123e68","89ec40a1","One study estimated winds near the ground from higher measurements, the other improved gust forecasts for wildfire warnings."],
  ["32166b04","25f1fbb4","Both models cut the cost of adding local detail to weather forecasts, one by zooming in and one by refining a coarse grid."],
  ["02bfaa48","86db857e","Both models account for how radiation travels through the atmosphere, one to simulate chemistry and one to forecast sunlight."],
  ["1bc3108b","f90034be","One team estimated the amount of airborne plastic, the other tested mixtures that might replace plastic film."],
  ["b13f5fcb","7e9b7106","Fossils in sediment record two different climates, from warmer Antarctic waters to life after Snowball Earth."],
  ["74ab05fe","67b7de77","One team separated two kinds of earthquake wave, the other isolated the fading vibrations of a black hole merger."],
  ["3113baa2","3919972f","Both teams trained software to recognise animal calls, using ocean recordings for whales and vibrating optical fibres for birds."],
  ["9e4f4ac5","1c9227f0","A dog’s movement hinted at missed scents, while a robot paired smell with airflow to follow a scent trail."],
  ["1c9227f0","95157390","A mosquito responds to a person’s scent before biting, while an ant-inspired sensor lets a robot follow an odour."],
  ["d425fbc2","f55da392","Microscope images revealed patterns on two tiny surfaces, from fungal spores to particles attached to cell membranes."],
  ["9cfef142","8eb51999","A camera trap can reveal details about a single animal, while many species sightings can reveal relationships between species."],
  ["03311c4a","3d8dd28c","One team watched blood flow change in a living fish, the other steered tiny robots through simulated blood vessels."],
  ["818ee1ef","0cb9e14c","Both studies ask how a tumour cell’s surroundings shape its behaviour, from nearby vessels to pressure in the tissue."],
  ["d8508d6b","637c3094","One microscope learnt which structures to image next, while another team tracked the same catalyst particles as they aged."],
  ["2d4189ca","e2efc98a","Practice concentrated a task in fewer neurons in monkeys, while sequential training produced specialised groups in artificial networks."],
  ["2d4189ca","12ec4be7","One team timed when monkeys began to reach, the other followed how monkeys learnt to control movement through a brain interface."],
  ["33b8d02d","3d81b3b6","One team decoded imagined movement from scalp signals, the other used an implant to turn movement intentions into supported steps."],
  ["1369bbba","0e384d40","One team tracked brief changes during sleep, while the other measured sleeping toddlers’ responses to speech."],
  ["d425fbc2","a07ff2ac","Both teams used machine learning to reveal tiny structures on cell surfaces, including sites where nerve cells exchange signals."],
  ["2a7b277b","a07ff2ac","Both teams used software to recover fine detail from electron microscope images, from nerve connections to individual atoms."],
  ["731f22cf","122803f3","One team studied which genes are active in different brain cells, the other how proteins reach tightly packed DNA."],
  ["70d4a8c0","b817e4f3","Both studies explore how elastic shapes bend, from a model of brain folds to a proof about a figure-eight knot."],
  ["b0965c67","de0278ea","Reflected light carried clues to the composition of icy worlds in one study and dried fruit in the other."],
  ["ec342a0e","de36e961","Overlapping points of light confused a star tracker and a galaxy survey, and both teams trained networks to separate them."],
  ["5f980112","135e1d3f","One team removed starlight to see a planet, while the other tracked a star’s wobble to infer an unseen companion."],
  ["3da31a9c","135e1d3f","Two searches of Gaia data used different clues, stellar colours for dust-producing giants and orbital motion for possible black holes."],
  ["089dfffa","ec862d4e","One team mapped possible dark matter distributions using simulated stars, while another tested dark matter ideas with a nuclear clock."],
  ["de36e961","e76f60a6","One team sifted sky images for distorted background galaxies, the other separated galaxies that appeared to overlap."],
  ["78944a40","8fd66c1d","The Webb telescope helped locate the distant home of a radio burst and measure an interstellar comet’s unusual methane."],
  ["59807854","c66155b4","One reader photographs Braille dots while the other feels their pressure and turns it into light."],
  ["51cd9940","c66155b4","Both use light to recognise patterns, from raised Braille dots to hand gestures."],
  ["cf061744","d4af72fa","A flying robot and a laser both use feedback to correct their aim when conditions change."],
  ["1c9227f0","0898523a","Both distinguish mixtures of gases, but the robotic antenna also senses which way the air is moving."],
  ["6fa05d84","59b66600","Gases reveal how a banana ripened, while reflected light gives clues to how sweet a citrus fruit tastes."],
  ["68752f54","c6d17066","A game-playing system chooses moves with hidden pieces while a maths system searches for shortcuts under time pressure."],
  ["61a77fac","67cfde1c","Both teams looked for misleading clues in data, from a car’s vision system to a model predicting the stock market."],
  ["6b8537af","9b31efca","A vibrating device and a ring of light each let one component handle more than one signal."],
  ["0a0139ce","59e30991","One robot uses water ripples to compute a route while a simulated circuit uses pressure in salty liquid to switch tasks."],
  ["a6e0d3c8","ffdaba92","Optical fibres probe lumps beneath a surface while a microscope looks for signs of a tumour in unstained tissue."],
  ["88045ee2","12206048","Both identify materials with lasers, using changes in polarisation for building materials and selected wavelengths for plastics."],
  ["40e1b3f0","221464c7","Both measure how little memory a model can use, whether it recognises movement or writes music."],
  ["972f720f","e810af7b","Computer checks deal with two different challenges here, an enormous existing proof and two fresh arguments about four-dimensional spheres."],
  ["1ed1290b","d6a61ce6","A patch that senses speech and a stretchable electrode both need to carry signals as the material bends."],
  ["107f4180","61702707","One simulation estimates how far a road could collapse and the other how bridge damage could delay evacuation."],
  ["de36e961","abac1f35","Both teams taught a model to tell objects apart and tested how well its training carried over to real photographs."],
  ["1bc3108b","358ed942","One team tested natural substitutes for plastic film while the other made a starting material for plastics from carbon dioxide."],
  ["43721f90","8c51e5a5","Confidence affects whether a language model answers and whether an image classifier flags a patch of seabed as uncertain."],
  ["6c698764","8e29afc5","A simpler approach beat more complex models in two tests, one on coffee roasting and one on semiconductor measurements."],
  ["980d5078","7046fa51","One team filtered sensor readings before reviewing video, the other removed background noise before searching for clusters in steel."],
  ["b6b00879","be8e0211","One AI system uses specialist models to investigate landscapes and the other reads papers to map species interactions."],
  ["61a77fac","c3e219ae","In both cases a promising prediction hid a data problem, from missing trading days to mismatched soil measurements."],
  ["b60b239c","db6dd1b6","One study proves a result about quantum training under specific assumptions while the other tests for an advantage on heart recordings."],
  ["52d0ec04","694f69d9","One optical network skips intermediate readings while another simulation tests a cheaper way to convert data into light."],
  ["c7aa84b4","f5c5612e","Both recover a pattern from partial clues, using stored memories in one case and a complete example signal in the other."],
  ["5bb0ed26","2c228b66","Magnetic changes store a neuron’s pulses in hardware and help sort images in a simulation."],
  ["509b876c","8761a70f","Both choose when to change a plan as energy needs compete with delivery deadlines or equipment wear."],
  ["4b1023ef","0d7464b5","One study asks whether smooth fluid motion can break down while the other rebuilds flow from a few moving particles."],
  ["3d943c39","dd17cae3","One team tested when the rules of fluid flow break down while the other modelled turbulence in simulations."],
  ["33b8d02d","9d7ef82e","Both work backwards from measurements to possible hidden causes, including the origin of signals recorded on the scalp."],
  ["61702707","17d34a6d","Both ask which parts of a network matter most by testing what happens when individual points or bridges disappear."],
  ["a28f454f","c139dea8","One study tracks how tiny differences can steer training apart while the other finds patterns that recur across datasets."],
  ["cd8556f4","2d98cd3f","One study uses AI for a single step in a proof about knots while the other tests whether AI can solve whole problems."],
  ["972f720f","8428e6f1","Both use Lean to check mathematical arguments, one concerning primes and the other the building blocks of symmetry."],
  ["f5e12897","c41d7392","Both use the arrangement of tumour cells to look for clues beyond the appearance of an individual cell."],
  ["975c8cfa","1369bbba","Sleep diaries show changes across a month while brain and eye recordings reveal changes within half a minute."],
  ["6b3a4c23","863f8849","Both compare how accurately clinicians read cases with and without an AI hint, using breast ultrasound or brain MRI."],
  ["759b0a0a","863f8849","Both measured how clinicians performed with AI assistance, from grading breast tissue to distinguishing neurological conditions."],
  ["1f01ed8e","1f972075","Both recover hidden structures from limited scans, from passages in the inner ear to layers of a memory chip."],
  ["70d4a8c0","1601fb93","Both model how tissues or materials deform and compare the predictions with scans of heart valves or brain folds."],
  ["8641cdd8","87e66185","Both search blood samples for patterns, using individual cells in one study and combinations of proteins in the other."],
  ["e0311e1a","6b3a4c23","Both teams analysed ultrasound images, measuring arteries in children and identifying suspicious breast tissue."],
  ["81e182f3","ffdaba92","Both combine a close-up of tissue with a wider view, one across 31 cancer types and the other on unstained prostate samples."],
  ["1d8fadda","3e23582a","A car learnt from brief human takeovers and a factory robot from less than 20 minutes of real training data per task."],
  ["bf19a091","15188bba","One study asks what three points can enclose in unusual spaces and the other how to recognise triangles in higher dimensions."],
  ["ba54a2eb","7bda893b","Both explore how changing a shape’s corners affects its curvature."],
  ["cbd2b829","c1da9020","Both test whether a model’s clues hold up beyond one hospital, for cancer in chest scans and for delirium in intensive care."],
  ["9eeb15f3","b5cbdd63","Both ask how to rearrange an existing covering, using strips for a disc and repeated tiles for a plane."],
  ["fc2b48a9","c4e71eaf","Both connect every pair of dots, then seek the fewest crossings in one puzzle and the most specially coloured triangles in the other."],
  ["74185def","8428e6f1","Both bound how far prime numbers can stray from their expected pattern, with a looser limit in the earlier argument."],
  ["bc0507e7","d99bd7ce","One study tests how precisely a model reads individual characters while the other shows how different wording can hide the same idea."],
  ["38013207","d512a12f","Both link heart images to later cardiovascular events, using X-rays from several angles or moving 3D models built from MRI scans."],
  ["47d28b98","ee31c75e","One Lean argument checks a shortcut for tiny machines while another challenges a proposed shortcut in infinite dimensions."],
  ["d57455b0","86332635","Both trials tested adding a treatment to an existing one, tracking survival in lung cancer and survival without recurrence in melanoma."],
  ["f914b3d0","1574a3e0","One study asked judges to spot machine answers while the other asked chemists which proposed reactions they preferred."],
  ["9eeb15f3","5c08c87a","One puzzle asks how little space a rotating needle needs and the other whether a small hole saves any covering material."],
  ["1c9d68f0","48a5a627","Both start with six neighbours touching a central object, then ask what the geometry allows next."],
  ["936fe21f","a24d4cec","One study links parental depression with later symptoms in children, the other links memories of childhood relationships with loneliness in adults."],
  ["dc80ca1f","a6adf93c","One puzzle asks how evenly two groups can share many traits while the other asks when triangular pieces can have exactly equal areas."],
  ["bb6a660e","87e66185","One team looked for clues to Parkinson’s in survey answers and the other in a combination of five blood proteins."],
  ["40e1b3f0","3e31cfa4","Both use movement as a signal, to adjust a virtual scene in one device and recognise activity on a small wearable in the other."],
  ["83a06c3d","d3255fa8","Both focus on high blood pressure, estimating risk during pregnancy in one study and testing an add-on treatment for a different group in the other."],
  ["b817e4f3","4a4a742c","Both ask how geometry constrains a loop, from its length on a curved surface to the shape of an elastic knot."],
  ["1f972075","6c15f8b7","Both reconstruct a 3D object from limited views, using one photograph of a part or a narrow range of microscope angles."],
  ["cd0f0d6d","5a543ea3","Both look for a quicker route through a quantum task, learning how a system evolves or preparing a chosen state."],
  ["1d70976b","a17906d0","Colouring the points of a network tests which neighbours can differ, while colouring its links reveals which patterns must appear."],
  ["7bda893b","19817988","Both ask how to smooth a shape, tackling sharp points and self-crossings in one case and seams between flat pieces in the other."],
  ["6fa05d84","3c31a06d","One sensor samples liquid from food to track spoilage while the other reads gases released as bananas ripen."],
  ["7bda893b","922a24ad","Both study how a surface bends, asking how quickly its slope can change or how to smooth it without introducing negative curvature."],
  ["dd4a6fca","cc591c47","One study explores how bacteria might calm immune activity in the lab while the other targets immune cells in people with Sjögren’s."],
  ["0c64b6bb","34f81880","Both studies used placebo comparisons to measure different outcomes, weight change and the need for pain relief after surgery."],
  ["e810af7b","94a8f949","Both reports describe computer checks at MIT, covering an argument about equations and two about four-dimensional spheres."],
  ["cc591c47","85849b89","Both examine how school environments relate to pupils’ wellbeing, using headteachers’ reports on phone rules and children’s allergy symptoms at greener schools."],
  ["86332635","8dde13c7","One team examined medical records after RSV vaccination while the other tested a personalised melanoma vaccine against a placebo."],
  ["cf061744","9e4dfb6a","Both demonstrate precise catches in flight, with a flying robot intercepting a target and a launch tower catching returning rocket stages."],
  ["a5ad67d0","46b45b6c","Irrigation carries nutrients onto farmland, while expanding farmland in an Egyptian valley coincided with falling groundwater reserves."],
  ["34171564","d6123e68","One team forecast days with dangerous fire conditions in Türkiye, the other refined forecasts of winds that fan fires in California."],
  ["4a2d26b8","d8997e0d","Astronomers used sky surveys to classify individual galaxies by shape and to spot groups that might be forming clusters."],
  ["9badbe91","39c68195","Fossils challenged assumptions about where two species lived, from gills in a supposed land pioneer to rainforest clues in human teeth."],
  ["58b227bd","48ef837b","Both teams overlaid geological hazard maps with information about where people live to identify those most exposed."],
  ["33b8d02d","d2612a5c","One model read differences in perceived size from brain scans, while the other recognised imagined movements from scalp signals."],
  ["38940d59","b6782359","Both studies read distortions in galaxy images, one to find dark matter clumps and the other to estimate properties of the Universe."],
  ["d2878680","8eb51999","Both studies linked species’ ranges to local climate, one to project habitat changes and the other to fill gaps in maps."],
  ["c382323b","11416b17","One team looked for the first signs of a cyclone, while another tested how well satellite images reveal its position and strength."],
  ["c382323b","2eb99b8b","One team estimated cyclone strength from images alone, while another combined images with recent storm history to forecast wind speed."],
  ["46b45b6c","15244716","Groundwater declined in both regions, alongside expanding farmland in Egypt and rising rainfall in eastern India."],
  ["47508ec0","67b7de77","The timing of seismic signals helped one team spot warning signs in a mine and another distinguish two kinds of earthquake wave."],
  ["0d7464b5","5dbd9814","One team recovered wave direction from a single radar station, the other reconstructed fluid flow from a handful of moving particles."],
  ["74ab05fe","78bde53f","One study followed a pair of stars before they merged, the other separated simulated vibrations left after black holes merged."],
  ["9f103cf5","6c701cac","One team retraced a faint object’s path through old images, while the other used brief sightings to predict where asteroids would appear next."],
  ["39c68195","43407edc","Cut marks on elephant bones revealed early human activity in Ethiopia, while traces in teeth pointed to a rainforest habitat in China."],
  ["7e9b7106","f43a14fa","Seabed sediments recorded past Antarctic ice loss, while simulations explored when warm water might reach beneath two ice shelves."],
  ["78944a40","99f83763","A quasar lit up gas in a galaxy one billion years after the Big Bang, while a radio flash led astronomers to a galaxy from two billion years later."],
  ["b1de412f","e8d7be6d","Tropical Pacific temperatures held clues to both record heat in the tropics and unusually mild winters in East Asia."],
  ["39c68195","f47fdc46","Researchers reconstructed human history from chemical traces in ancient teeth in China and DNA from people around the North Sea."],
  ["6c701cac","746d4a75","One team predicted asteroid positions a day ahead, while another followed simulated orbits for 10,000 years to identify Earth’s companions."],
  ["86db857e","cd642284","City sensors revealed a decade of changes in traffic pollution, while a computer model simulated a year of atmospheric chemistry in minutes."],
  ["59ac2514","a9a2c415","Filtering out lookalike collisions let one team recover discarded data and another search for an exceptionally rare decay."],
  ["b533dab2","ba4d2a7b","Both teams worked around a shortage of examples, learning from incomplete particle tracks or jets without a clean reference."],
  ["2b14658e","9dc9360a","One team predicted when steel would bend permanently, while the other measured that threshold for a new alloy at 2,000°C."],
  ["7e963277","7046fa51","One study explains why atoms gather around defects in zirconium, while the other spots tiny clusters in steel."],
  ["8732fe06","a9a2c415","At CERN, one team transported trapped antiprotons and another looked for a muon and its antiparticle emerging together."],
  ["f914b3d0","34a9a456","Chemists judged proposed ways to make molecules in one study, while a robot tested reactions in the lab in the other."],
  ["d839e754","d6a61ce6","Both teams designed flexible electronics, one to generate electricity from heat and the other to carry current while stretched."],
  ["9023a58f","47508ec0","Both looked for early warnings of sudden change, in the spread of forecasts or the timing of tiny underground fractures."],
  ["b0092807","d4af72fa","One team calculated how to light 16 vials evenly, while the other worked out how to realign a laser mirror."],
  ["428cb2bf","a9d011e2","Both uncovered unexpected patterns, one inside a model of nuclear masses and the other in snapshots of excited atoms."],
  ["d1a8c20c","17f9ddd0","Both AI-assisted theoretical claims await independent scrutiny, one on the force binding quarks and one on cosmic expansion."],
  ["c5e12e79","c941f49a","Both teams compared material recipes, targeting hardness in alloys and resistance to bending or splitting in concrete."],
  ["176f7656","79cf74bd","Both calculate energy from electron behaviour, tracking spin in iron–sulphur clusters or electron pairs in sugar and water."],
  ["0ab40a63","2a02efbe","Both use atomic simulations to study stability, asking when gold melts or which arrangement of molecules forms a more stable crystal."],
  ["297094ae","b6055b86","Both inferred the structure of unknown molecules, and the mouse gut study checked its answer by making a reference compound."],
  ["0d7464b5","0882db37","Both represent flowing liquids as moving points, predicting where particles travel or reconstructing the flow from their tracks."],
  ["1416272c","afa6883f","One study sped up materials predictions using a language model, while the other showed where such models struggle with atomic positions."],
  ["0575ae6c","cb2e56ce","One model generated patterns of light to form holograms, while the other reconstructed a twisted beam from brightness readings."],
  ["befad1b4","47fdbdef","Both screened computer-generated crystals, but only the porous crystal study went on to make four designs in the lab."],
  ["9eb50a42","358ed942","One study predicted how molecules sit on catalyst surfaces, while the other tested a new metal surface for converting carbon dioxide."]
];
