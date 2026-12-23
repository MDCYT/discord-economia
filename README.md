
# Discord Economia

Un modulo que simplifica la parte de economia en bots de Discord y otros tipos de bots.

## Novedades 1.1.0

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

## Authors

- [@MDCDEV](https://github.com/MDCYT)
