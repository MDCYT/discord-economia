
# Discord Economia

[![npm version](https://img.shields.io/npm/v/discord-economia)](https://www.npmjs.com/package/discord-economia)
[![npm downloads](https://img.shields.io/npm/dm/discord-economia)](https://www.npmjs.com/package/discord-economia)
[![CI](https://github.com/MDCYT/discord-economia/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MDCYT/discord-economia/actions/workflows/ci.yml)
[![License](https://img.shields.io/npm/l/discord-economia)](https://www.npmjs.com/package/discord-economia)

Modulo CommonJS para manejar balances, bancos, transferencias y cooldowns en bots de Discord u otras aplicaciones Node.js.

## Novedades 1.2.0

- Migracion de persistencia desde `megadb` a `megadbx`.
- Correccion de validaciones para valores falsy (`0`, `false`) en operaciones clave.
- Nuevos manejadores de cooldown por usuario y servidor:
  - `getCooldownUserGuild(userID, guildID, cooldownType, now?)`
  - `setCooldownUserGuild(userID, guildID, cooldownType, cooldownMs)`
  - `claimCooldownUserGuild(userID, guildID, cooldownType, now?)`
- Nuevo utilitario de migracion:
  - `migrateLegacyJson(filePath?)`
- Suite de tests reales automatizados (`npm test`).
- Nuevas funciones extras:
  - `transferMoneyUserGuild(fromUserID, toUserID, guildID, amount, type?)`
  - `getTopUsersGuild(guildID, limit?, type?)`
- Resumen contable por servidor:
  - `getEconomySummaryGuild(guildID)` calcula usuarios, dinero en cartera, dinero en banco y riqueza total sin modificar datos.
- Conserva la API CommonJS y las funciones existentes.
- Adaptadores de base de datos configurables sin cambiar las funciones de economia.
- Adaptadores para MongoDB y Supabase; SQLite, PostgreSQL, MariaDB y otros motores pueden conectarse con el contrato personalizado.
- Cache en memoria o Redis con expiracion e invalidacion por servidor.

## Uso

Instala el paquete:

```bash
npm install discord-economia
```

Ejemplo minimo:

```javascript
const economy = require("discord-economia");

(async () => {
    await economy.createGuild("1836213912", { currency: "S/" });
    await economy.createUserGuild("123456789", "1836213912", {
        balance: 100,
        bank: 50
    });

    const user = await economy.obtainDataUser("123456789", "1836213912");
    console.log(user.balance);
})();
```


## Documentacion

### Para crear una nueva base de datos de servidor
```javascript
const { createGuild } = require("discord-economia")
createGuild("GuildID", {config})
```
Ejemplos:
```javascript
const { createGuild } = require("discord-economia")
createGuild("1836213912")

/* OutPut example:
{
  language: 'en-US',
  date: 'dd/mm/yyyy',
  time: 'HH:mm:ss',
  currency: '$',
  country: 'US',
  users: {}
}
*/

const { createGuild } = require("discord-economia")
createGuild("1836213912", {
    country: "PE"
})

/* OutPut example:
{
  language: 'en-US',
  date: 'dd/mm/yyyy',
  time: 'HH:mm:ss',
  currency: '$',
  country: 'PE',
  users: {}
}
*/
```

### Para crear una nueva base de datos de usuario del servidor
```javascript
const { createUserGuild } = require("discord-economia")
createUserGuild("UserID", "GuildID", {config})
```
Ejemplos:
```javascript
const { createUserGuild } = require("discord-economia")
createUserGuild("121212", "1836213912")

/* OutPut example:
{
  balance: 0,
  bank: 0,
  daily: { last: 0, cooldown: 0 },
  weekly: { last: 0, cooldown: 0 },
  monthly: { last: 0, cooldown: 0 },
  yearly: { last: 0, cooldown: 0 },
  inventory: { items: {}, max: { items: 0, slots: 0 } },
  settings: { avatar: false, tag: false, level: false, xp: false }
}
*/

const { createUserGuild } = require("discord-economia")
createUserGuild("121212", "1836213912", {
    balance: 12,
    bank: 12,
})

/* OutPut example:
{
  balance: 12,
  bank: 12,
  daily: { last: 0, cooldown: 0 },
  weekly: { last: 0, cooldown: 0 },
  monthly: { last: 0, cooldown: 0 },
  yearly: { last: 0, cooldown: 0 },
  inventory: { items: {}, max: { items: 0, slots: 0 } },
  settings: { avatar: false, tag: false, level: false, xp: false }
}
*/
```

### Para consultar el resumen de la economia de un servidor

```javascript
const { getEconomySummaryGuild } = require("discord-economia");

(async () => {
    const summary = await getEconomySummaryGuild("1836213912")
    console.log(summary)
})()
```

La funcion devuelve `guildID`, `userCount`, `totalBalance`, `totalBank` y `totalWealth`. Los datos existentes en formato numerico o numerico como texto se contabilizan, y los importes invalidos se consideran cero para que registros legacy defectuosos no interrumpan la consulta.

### Bases de datos personalizadas

MegaDBSafe sigue siendo el almacenamiento predeterminado si no configuras nada. Para usar SQLite, PostgreSQL, MariaDB u otro motor, instala el driver que prefieras y conectalo con un adaptador que implemente `has(path)`, `get(path)` y `set(path, value)`. `has` debe devolver un booleano; `get` debe leer el valor y `set` debe reemplazarlo. Los paths usan el formato anidado existente, por ejemplo `guildID.users.user-userID.balance`.

Configura el adaptador al iniciar el bot, antes de llamar cualquier funcion de economia. El paquete no instala drivers de SQL ni migra datos automaticamente; cada adaptador es responsable de conservar la semantica de paths y de decidir como guardar o migrar sus datos.

MongoDB y Supabase tienen adaptadores incluidos que reciben sus clientes oficiales. Sus drivers no se instalan por defecto: agrega solo el cliente del proveedor que uses. Otros proveedores se conectan con el mismo contrato, sin obligar a todos los usuarios a instalar clientes de SQL.

Instala el driver del proveedor que elegiste (por ejemplo, `mongodb` o `@supabase/supabase-js`). Ejecuta los ejemplos con `await` dentro de una funcion async de inicio del bot y configura el adaptador antes de usar cualquier funcion de economia.

```javascript
const {
    configureDatabase,
    closeDatabase
} = require("discord-economia")

// Implementa estas operaciones usando el driver SQL que elegiste.
const sqlAdapter = {
    has: (path) => myDatabase.has(path),
    get: (path) => myDatabase.get(path),
    set: (path, value) => myDatabase.set(path, value)
}

await configureDatabase(sqlAdapter)
// Al apagar el bot:
await closeDatabase()
```

#### MongoDB

Instala `mongodb` y pasa una coleccion al adaptador. Guarda un documento por servidor como `{ _id: guildID, data: guildData }`; cada servidor debe mantenerse por debajo del limite BSON de 16 MiB.

```javascript
const { MongoClient } = require("mongodb")
const { configureDatabase, createMongoAdapter, closeDatabase } = require("discord-economia")

const client = new MongoClient(process.env.MONGODB_URI)
await client.connect()
await configureDatabase(
    createMongoAdapter(client.db("discord").collection("economy"))
)

// Al apagar el bot:
await closeDatabase()
await client.close()
```

#### Supabase

Crea la tabla y la funcion RPC una vez desde el SQL Editor de Supabase:

```sql
create table public.discord_economy_guilds (
  guild_id text primary key,
  data jsonb not null default '{}'::jsonb
);

create or replace function public.discord_economy_set_path(
  p_guild_id text,
  p_path text[],
  p_value jsonb
)
returns void
language plpgsql
security invoker
as $$
begin
  if coalesce(array_length(p_path, 1), 0) = 0 then
    insert into public.discord_economy_guilds (guild_id, data)
    values (p_guild_id, p_value)
    on conflict (guild_id) do update set data = excluded.data;
  else
    insert into public.discord_economy_guilds (guild_id, data)
    values (p_guild_id, '{}'::jsonb)
    on conflict (guild_id) do nothing;

    update public.discord_economy_guilds
    set data = jsonb_set(data, p_path, p_value, true)
    where guild_id = p_guild_id;
  end if;
end;
$$;
```

Instala `@supabase/supabase-js` y crea el cliente en el servidor. No expongas una service-role key en el cliente del bot:

```javascript
const { createClient } = require("@supabase/supabase-js")
const { configureDatabase, createSupabaseAdapter } = require("discord-economia")

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
await configureDatabase(createSupabaseAdapter(supabase))
```

### Cache Redis opcional

Puedes envolver cualquier adaptador con una cache Redis v4. Las escrituras hechas a traves del adaptador invalidan las entradas de cache del servidor afectado. Instala `redis` solo si vas a usar esta opcion.

```javascript
const { createClient } = require("redis")
const {
    configureDatabase,
    createRedisCacheAdapter,
    closeDatabase
} = require("discord-economia")

const redis = createClient()
await redis.connect()

const cachedAdapter = createRedisCacheAdapter(sqlAdapter, redis, {
    ttlSeconds: 60
})
await configureDatabase(cachedAdapter)

// Al apagar el bot, cierra ambos recursos:
await closeDatabase()
await redis.quit()
```

Configura la cache para que todas las escrituras pasen por ella; cambios directos al SQL quedan visibles al expirar el TTL. `closeDatabase()` cierra el adaptador configurado, pero el cliente Redis pertenece a tu aplicacion y debe cerrarse por separado.

Si quieres mantener MegaDBSafe como almacenamiento y agregarle Redis, configura la cache alrededor del adaptador predeterminado:

```javascript
await configureDatabaseCache((defaultAdapter) =>
    createRedisCacheAdapter(defaultAdapter, redis, { ttlSeconds: 60 })
)
```

### Cache en memoria (RAM)

Para una cache local al proceso, usa `createMemoryCacheAdapter`. Es util cuando el bot corre en una sola instancia; limita entradas y expira datos por TTL. Cada escritura invalida la cache local completa para evitar lecturas obsoletas.

```javascript
const {
    configureDatabaseCache,
    createMemoryCacheAdapter
} = require("discord-economia")

await configureDatabaseCache((defaultAdapter) =>
    createMemoryCacheAdapter(defaultAdapter, {
        ttlMs: 10_000,
        maxEntries: 5_000
    })
)
```

Redis comparte cache entre varias instancias; la cache RAM no. Para cachear un adaptador SQL o Mongo personalizado, envuelvelo directamente con `createMemoryCacheAdapter(adapter, options)` o `createRedisCacheAdapter(adapter, redisClient, options)` y pasa el resultado a `configureDatabase()`.

### Cierre y manejo de errores

Llama `closeDatabase()` al apagar la aplicacion para vaciar y cerrar el adaptador. Si Redis lo creaste en tu aplicacion, cierralo tambien (`await redis.quit()`). Los errores del driver y de Redis se propagan para que el bot pueda registrarlos y decidir como recuperarse.

## Authors

- [@MDCDEV](https://github.com/MDCYT)
