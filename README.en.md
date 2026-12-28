# CineMundo

[Português](README.md) | **English**

Website for a fictitious cinema: movie catalog, showtimes, seat map and ticket purchase. It has a frontend in HTML, CSS and JavaScript, a REST API in Node.js with Express, and a PostgreSQL database.

**You can try it without creating an account or installing a database.** With no configuration, the project uses a PostgreSQL that runs inside Node itself.

The website is in Portuguese.

![Home page with the movies now showing](docs/prints/inicio.png)

| Choosing seats | Receipt |
|---|---|
| ![Seat map and purchase form](docs/prints/compra.png) | ![Purchase receipt](docs/prints/comprovante.png) |

## How to run

You need [Node.js](https://nodejs.org) 22 or newer.

1. Download the project (**Code > Download ZIP** button) and extract it.
2. Open a terminal in the extracted folder, the one that contains `package.json`.
3. Run:

```
npm install
npm start
```

4. Keep the terminal open and go to <http://localhost:3000> in your browser.

Do not open `index.html` directly from the folder or through Live Server: the page needs the API, which only exists after `npm start`.

If port 3000 is in use, create a `.env` file with the line `PORT=3001`.

## Admin panel

The sales summary, purchases and contact messages are at <http://localhost:3000/painel.html>. When `ADMIN_KEY` is set, the page asks for the key. Without it, as in local use, the panel opens directly.

![Panel with a summary, purchases and fictitious messages](docs/prints/painel.png)

## How to test

```
npm test
```

There are 30 tests. They start the API with a new database and make real requests: record management, invalid input, purchases, ten people competing for the same seat and protection of the admin routes. On GitHub Actions, the same tests also run against a PostgreSQL server.

## API

| Route | Operations | Read access |
|---|---|---|
| `/filme`, `/genero`, `/sala`, `/assento`, `/sessao` (movie, genre, theater, seat, showtime) | GET, POST, PUT, DELETE | public |
| `/formaPagamento` (payment method) | GET, POST | public |
| `/cliente`, `/ingresso` (customer, ticket) | GET, POST, PUT, DELETE | admin |
| `/pagamento` (payment) | GET, POST, PUT | admin |
| `/acesso` (access credentials) | GET, POST | admin |
| `/filme/:id/sessoes` | GET: the movie's upcoming showtimes | public |
| `/sessao/:id/assentos` | GET: free and taken seats | public |
| `/compra` (purchase) | POST: purchase of 1 to 6 seats | open, rate limited |
| `/painel` (panel) | GET: summary, latest purchases and messages | admin |
| `/contato` (contact) | GET admin only, POST rate limited | admin |

Every change to these records also requires admin access. In local use without `ADMIN_KEY`, everything is open for you to try. When the key is set, send it in the `x-admin-key` header.

Example: `http://localhost:3000/sala/2` returns

```json
{"id":2,"nome_sala":"Sala 2","capacidade":24,"tipo_projecao":"3D","tipo_sala":"VIP","acessibilidade":true}
```

## Structure

```
api/index.js        starts the server
api/app.js          brings together the site, routes and protection
api/db.js           connection: PostgreSQL or local database
api/recursos.js     fields and rules for each type of record
api/crud.js         creates the record routes from recursos.js
api/bilheteria.js   showtimes, seats, purchases and contact
api/painel.js       data for the admin panel
api/validacao.js    checks the data received
api/erros.js        turns errors into clear responses
banco/              schema and sample data in SQL
public/             website
testes/             automated tests
```

## Design decisions

- **A single SQL codebase.** The original database was a SQL Server that went offline. The project moved to PostgreSQL. On your computer it uses [PGlite](https://pglite.dev), which is PostgreSQL compiled to run in Node; in the cloud, it uses a regular server. The code is the same.
- **The database prevents double selling.** There is a unique constraint on showtime and seat. A purchase is a transaction: if one seat fails, nothing is saved.
- **The price comes from the server.** The browser only sends the showtime, seats and payment method.
- **Records defined by description.** The repeated routes became a single `crud.js`, driven by `recursos.js`.

The list of problems found in the previous version is in [docs/PROBLEMAS.md](docs/PROBLEMAS.md) (in Portuguese).

## Cloud database (optional)

1. Create a free database on [Neon](https://neon.com) and copy the connection string.
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `ADMIN_KEY`.
3. Run `npm start`. The tables and sample data are created automatically.

To publish the site, the `render.yaml` file describes the service on [Render](https://render.com) (**New > Blueprint**). It asks for `DATABASE_URL` and generates `ADMIN_KEY`.

Free plan limits, checked in December 2026:

- [Neon](https://neon.com/docs/introduction/plans): 1 GB per project, 100 CU-hours per project per month and suspension after 5 minutes without use. A CU is the size of the machine: on the smallest one, 0.25 CU, 100 CU-hours equal 400 hours of running time.
- [Render](https://render.com/docs/free): the service sleeps after 15 minutes without visits, so the first visit is slow. Render's free PostgreSQL expires after 30 days, which is why Neon is suggested.

## Known limitations

- The local database is kept in memory: when you stop the server, purchases and records are lost. With `DATABASE_URL`, they are kept.
- There is no customer login or real payment. `/acesso` only stores the hashed password.
- A showing cannot run past midnight.
- The player depends on YouTube, which may be blocked on some networks.
- Deployment to Neon and Render is prepared but has not been tested on those services yet. The code was tested with an installed PostgreSQL 16 server.

## Credits

- Code: [matheusthsanches](https://github.com/matheusthsanches). This is an evolution of an academic project made by a team of two. The first version of the API was written by a project teammate.
- Movies: *Sintel*, *Big Buck Bunny* and *Tears of Steel*, open short films by the [Blender Foundation](https://studio.blender.org/films/), under Creative Commons Attribution. The posters are original drawings.
- Theaters, showtimes, prices and ratings are fictitious.
