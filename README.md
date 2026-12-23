
# Discord Economia

Un modulo que simplifica la parte de economia en bots de Discord y otros tipos de bots.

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
- Cache Redis opcional con expiracion e invalidacion por servidor.

Para usar:


## Uso

```javascript
const Database = require("discord-economia")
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
createGuild("UserID", "GuildID", {config})
```
Ejemplos:
```javascript
const { createGuild } = require("discord-economia")
createGuild("121212", "1836213912")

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

const { createGuild } = require("discord-economia")
createGuild("121212", "1836213912", {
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

## Authors

- [@MDCDEV](https://github.com/MDCYT)
