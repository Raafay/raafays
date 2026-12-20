const sources=[
 "https://academic.oup.com/mnras/article/406/1/342/1073212",
 "https://www.nasa.gov/news-release/artificial-intelligence-nasa-data-used-to-discover-eighth-planet-circling-distant-star/",
 "https://www.nasa.gov/universe/exoplanets/new-deep-learning-method-adds-301-planets-to-keplers-total-count/",
 "https://www.esa.int/articles/about-us/directorates/science/1400-quirky-objects-found-in-hubble-s-archive",
 "https://www.nature.com/articles/s41586-019-1923-7",
 "https://www.nature.com/articles/s41586-021-03819-2",
 "https://www.nature.com/articles/s41586-021-03828-1",
 "https://www.nature.com/articles/s41586-024-07487-w",
 "https://www.nature.com/articles/s41586-021-04086-x",
 "https://www.nature.com/articles/s41586-022-05172-4",
 "https://www.nature.com/articles/s41586-023-06924-6",
 "https://storage.googleapis.com/deepmind-media/DeepMind.com/Blog/alphaevolve-a-gemini-powered-coding-agent-for-designing-advanced-algorithms/AlphaEvolve.pdf",
 "https://deepmind.google/blog/alphageometry-an-olympiad-level-ai-system-for-geometry/",
 "https://arxiv.org/abs/2502.03544",
 "https://deepmind.google/research/publications/22598/",
 "https://www.nature.com/articles/s41586-024-08252-9",
 "https://www.nature.com/articles/s41586-023-06735-9",
 "https://www.nature.com/articles/s41586-018-0438-y",
 "https://blacklight.science/posts/papers-report-rng-data/"
];
const studies=`2010|Galaxy Zoo|Astronomy,Computing|Benchmark|Teaching a computer to recognise galaxies|Volunteers sorted galaxies by shape. A neural network learned from their decisions and reproduced many of the classifications.|Astronomers could use the model to sort large surveys and leave uncertain cases for people.
2017|Kepler-90i|Astronomy,Physics|Observation|An eighth planet in a distant solar system|A neural network picked up faint, repeated dips in starlight in archived Kepler data. Researchers checked the signal and identified a planet that orbits every 14.4 days.|Old observations can still reveal planets that earlier searches overlooked.
2021|ExoMiner|Astronomy,Statistics|Validation|301 planets move off the candidate list|ExoMiner learned to distinguish signs of orbiting planets from lookalikes. Astronomers used its assessments to validate 301 candidates in the Kepler archive.|This gives astronomers a larger sample for studying which kinds of planets are common. Validation here is statistical.
2026|Hubble archive|Astronomy,Computing|Observation|Over 800 undocumented objects in Hubble images|Astronomers used AI to sift through nearly 100 million image cutouts in two and a half days. They found nearly 1,400 unusual objects, over 800 previously undocumented.|Researchers now have a shortlist for follow-up observations. An unusual image alone does not establish a new type of object.
2020|AlphaFold|Biology,Physics|Prediction|How far apart are the parts of a protein?|A model estimated distances between pairs of building blocks in a protein. Researchers used those estimates to work out how the chain might fold.|A likely shape gives scientists a starting point for experiments on what the protein does.
2021|AlphaFold 2|Biology,Physics,Computing|Benchmark|Predicting a protein’s shape from its sequence|AlphaFold 2 learned how a protein’s sequence constrains its three-dimensional shape. In a blind test, many predictions came close to structures measured in the lab.|A predicted shape can help researchers choose which parts to investigate. Confidence varies across the structure.
2021|Human proteins|Biology,Medicine|Prediction|A first look at thousands of human proteins|Researchers applied AlphaFold to nearly all the proteins in the human reference set. The resulting models filled many gaps in what was known about their shapes.|Scientists can look up a protein and decide which regions merit closer study. Some regions remain uncertain.
2024|AlphaFold 3|Biology,Chemistry,Medicine|Prediction|How proteins fit together with other molecules|AlphaFold 3 predicts how proteins, DNA, RNA and smaller molecules might assemble. It improved on several earlier methods in tests against known structures.|Researchers can prioritise possible interactions for experiments. A predicted fit alone cannot establish that a medicine works.
2021|Knot theory|Maths,Geometry|Proof|A hidden link between two ways to describe a knot|A neural network pointed mathematicians towards a link between the geometry of a knot and an algebraic property called its signature. The mathematicians proved a relationship.|The proof gives researchers a way to use one description of a knot to constrain the other.
2022|AlphaTensor|Maths,Computing|Algorithm|Fewer steps to multiply grids of numbers|AI treated matrix multiplication as a game and found shorter ways to multiply certain small matrices. Some records apply only under special arithmetic rules.|Matrices underpin graphics and simulations. A shorter calculation can help, though actual speed depends on the hardware.
2023|FunSearch|Maths,Computing|Construction|How many points can fit without three in a line?|For the cap set problem, a language model wrote computer programs and a checker scored their answers. One program found a larger arrangement in a nine-dimensional mathematical space.|This raises the minimum we know is possible. The exact maximum remains open.
2025|AlphaEvolve|Maths,Geometry,Computing|Construction|593 spheres can touch one central sphere|In eleven dimensions, AI searched for code that could arrange identical spheres around a central one. It found a configuration with 593 neighbours and no overlaps.|That establishes a lower bound. Whether even more spheres fit remains an open question in geometry.
2024|AlphaGeometry|Geometry,Maths,Computing|Benchmark|A machine finds the missing line in a proof|A neural network suggested extra lines and points. A reasoning engine used them to prove 25 of 30 past Olympiad geometry problems.|The combination shows how a creative suggestion can be checked step by step. These were previously solved problems.
2025|Geometry 2|Geometry,Maths|Preprint|A wider range of geometry proofs|AlphaGeometry2 expanded the language available to describe problems and improved how the system searches for proofs. Its authors report performance above the average gold medallist on their geometry test.|The result helps measure automated reasoning on a defined set of problems. It covers one part of the Olympiad.
2023|GraphCast|Weather,Physics,Computing|Benchmark|Ten days of weather in under a minute|GraphCast learned from historical weather records. Its forecasts beat the comparison system on about 89% of the combinations of variables and forecast times tested.|Fast forecasts could help forecasters explore a storm’s likely path. This score is an average across tests.
2024|GenCast|Weather,Statistics|Benchmark|Many possible paths for one storm|GenCast generates a set of possible weather forecasts up to 15 days ahead. The spread between them gives a measure of uncertainty.|Forecasters can estimate the chance of severe conditions even when the most likely forecast looks mild.
2023|GNoME|Materials,Chemistry,Physics|Prediction|Which new crystals might hold together?|A neural network proposed crystal structures. Researchers used physics calculations to test which candidates looked stable.|This narrows the search for useful materials. A crystal that appears stable in a calculation may still be difficult to make.
2018|Aftershocks|Earth science,Physics,Statistics|Prediction|Where might aftershocks strike?|Researchers trained a neural network on changes in stress around past earthquakes and compared its predictions with observed aftershock locations.|The work explores which physical clues help map risk after a quake. It cannot tell us exactly when the next shock will happen.
2026|Blacklight|Statistics,Computing|Under review|When measurements match a random number generator|Blacklight used AI-assisted screening and statistical checks to flag 500 papers in which reported measurements matched computer-generated sequences.|The matches give editors specific data to investigate. A match alone cannot establish intent or identify who was responsible.`.split('\n').map((row,id)=>{
 const [year,name,tags,status,title,what,why]=row.split('|');
 return {id,year:+year,name,tags:tags.split(','),status,title,what,why,source:sources[id]};
});
