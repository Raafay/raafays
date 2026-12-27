// The quiz's categories, in the order they're offered. The questions are in quiz.json.
//
// To add a category: give it a short id here (small letters only), then add the same
// id to quiz.json with three lists of questions, easy, medium and hard. Each question
// is [question, right answer, wrong, wrong, wrong]. A game takes up to 8 easy, 7 medium
// and 5 hard ones from a category, so have more than that. Nothing else needs changing.

export const CATEGORIES = {
  potter: 'Harry Potter',
  general: 'General knowledge',
  films: 'Films and TV',
  heroes: 'Superheroes',
  food: 'Food',
  sport: 'Sport',
  world: 'Around the world',
  history: 'History',
  science: 'Science and space',
  animals: 'Animals',
  games: 'Video games',
  maths: 'Quick maths'
}
