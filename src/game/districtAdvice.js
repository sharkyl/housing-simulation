import { TERM } from './districtEngine.js'

export function advice(game, book, next) {
  if (game.cash + next.net < 0) return 'We’re headed into debt. Check program costs before the next payroll.'
  if (game.winterUntil && game.month === game.winterUntil)
    return 'Our winter lease ends next month. We’ll lose 12 beds.'
  if (game.fastHomes) return 'The housing grant cuts a month off our next apartment build.'
  if (game.month >= TERM - 2) return 'Check the opening date before you spend. The election is almost here.'
  if (game.teams.some(team => team.type === 'work') && !game.sites.some(site => site.type === 'market'))
    return 'A market gives trainees a place to work. Each team could help two more people a month.'
  if (book.outside && book.beds > book.sheltered && !game.teams.some(t=>t.type==='outreach'))
    return 'Empty beds? Check residents’ needs. Try private rooms, pet-friendly beds or 24-hour access at your next shelter.'
  if (book.sheltered > 32)
    return 'More than 32 people are relying on shelter. Opening apartments could ease the strain on beds and approval.'
  if (game.month === 0 && game.sites.length === 1)
    return 'Try the shelter options to see who’d come indoors. Green lots add four beds for $15k more.'
  if (game.month === 1 && !game.teams.length)
    return 'Rent assistance takes two months to launch. Start early to help neighbors stay housed.'
  if (game.month === 3 && game.cash >= 32)
    return 'The council votes on temporary beds next month. Keep $32k handy if you want that option.'
  if (game.month === 6 && book.markets)
    return 'Apartments next door can earn a market another $3k a month once people move in.'
  if (game.month === 12 && book.outside > 18)
    return 'Getting down to 18 people outside would help turn approval around.'
  return null
}
