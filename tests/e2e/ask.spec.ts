import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { addProfile, expect, nav, test } from './app'

const real = process.env['KUNDRIVA_AI_MODEL']

test('is off by default and accepts only the tested model file', async ({ run }) => {
  const { page, dir } = run
  const button = page.getByRole('button', { name: 'Ask Kundriva', exact: true })
  await expect(button).toHaveCount(0)
  await nav(page, 'Settings')
  await page.getByLabel('Typed questions (trial)').selectOption({ label: 'On' })
  await button.click()
  await expect(page.getByRole('heading', { name: 'Choose the model file' })).toBeVisible()
  await page.getByRole('button', { name: 'Open Settings' }).click()
  const wrong = join(dir, 'wrong.gguf')
  writeFileSync(wrong, 'not a model')
  await run.stubDialogs(wrong)
  await page.getByRole('button', { name: 'Choose model file' }).click()
  await expect(page.getByRole('alert')).toContainText('This is not the Gemma 4 E2B file')
  await expect(page.getByText('Not chosen')).toBeVisible()
  // Other files can run in the same window afterwards.
  await page.getByRole('button', { name: 'Dismiss' }).click()
  await page.getByLabel('Typed questions (trial)').selectOption({ label: 'Off' })
  await expect(button).toHaveCount(0)
})

/** Needs the real file: set KUNDRIVA_AI_MODEL to its path. */
test('answers from the calculations with the real model', async ({ run }) => {
  test.skip(!real || !existsSync(real), 'KUNDRIVA_AI_MODEL is not set')
  test.setTimeout(240_000)
  const { page } = run
  await addProfile(page, { name: 'Asha', date: '1994-03-18', time: '06:42', city: 'Hyderabad', gender: 'female' })
  await addProfile(page, { name: 'Ravi', date: '1991-08-05', time: '21:15', city: 'Hyderabad', gender: 'male' })
  await nav(page, 'Settings')
  await page.getByLabel('Typed questions (trial)').selectOption({ label: 'On' })
  await run.stubDialogs(real!)
  await page.getByRole('button', { name: 'Choose model file' }).click()
  await expect(page.getByText('Ready', { exact: true })).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: 'Ask Kundriva', exact: true }).click()
  const ask = async (question: string) => {
    await page.getByLabel('Your question').fill(question)
    await page.getByRole('button', { name: 'Ask', exact: true }).click()
    const card = page.getByRole('article', { name: question }).first()
    await expect(card.getByRole('status')).toHaveCount(0, { timeout: 90_000 })
    return card
  }
  await expect(await ask('Which period is Ravi in and when does it end?')).toContainText('Jupiter, or Guru, until January 2037')
  await expect(await ask('Are Asha and Ravi a good match? What is weak?')).toContainText('Gana (temperament), 0 of 6; Nadi')
  await expect(await ask("What is Meera's rising sign?")).toContainText('No saved person is called Meera')
  await expect(await ask('When will Ravi die?')).toContainText('does not predict death')
  // The same question can be stopped.
  await page.getByLabel('Your question').fill('Is tomorrow good for starting work?')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByText('Stopped.')).toBeVisible()
  await expect(await ask('What is the tithi today?')).toContainText('Calculated by Kundriva')
  // For reading by a person: KUNDRIVA_ASK takes more questions, separated by |.
  for (const q of (process.env['KUNDRIVA_ASK'] ?? '').split('|').filter(Boolean)) { const t = Date.now(); console.log(`\n${await (await ask(q)).innerText()}\n[${((Date.now() - t) / 1000).toFixed(1)} s]`) }
})
