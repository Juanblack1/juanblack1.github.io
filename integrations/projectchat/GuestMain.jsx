import { useEffect, useState } from 'react'
import { useStateProvider } from '@/context/StateContext'
import { reducerCases as R } from '@/context/constants'
import {
  enter,
  getConversationMessages,
  markConversationRead,
  watchMessages,
  inviteLink,
} from '@/utils/SupabaseChat'
import Chat from './Chat/Chat'
import ChatList from './Chatlist/ChatList'
import Empty from './Empty'
import SearchMessages from './Chat/SearchMessages'
export default function Main() {
  const [{ userInfo, currentChatUser, messagesSearch }, dispatch] =
      useStateProvider(),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    enter()
      .then((u) => {
        if (active) dispatch({ type: R.SET_USER_INFO, userInfo: u })
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [dispatch])
  useEffect(() => {
    if (!currentChatUser?.id) return
    let active = true,
      stop
    setError('')
    getConversationMessages()
      .then(async (rows) => {
        if (!active) return
        dispatch({ type: R.SET_MESSAGES, messages: rows })
        stop = watchMessages(rows.at(-1)?.id || 0, (row) =>
          dispatch({ type: R.ADD_MESSAGE, newMessage: row }),
        )
        await markConversationRead()
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
      stop?.()
    }
  }, [currentChatUser?.id, dispatch])
  if (error)
    return (
      <div className="p-8 text-primary-strong" role="alert">
        {error}{' '}
        <button onClick={() => location.reload()}>Tentar novamente</button> ·{' '}
        <a href="/">Abrir minha sala</a>
      </div>
    )
  if (!userInfo)
    return (
      <div className="p-8 text-primary-strong" role="status">
        Abrindo sua sala privada…
      </div>
    )
  const link = inviteLink()
  return (
    <div className="h-screen flex flex-col bg-search-input-container-background">
      <div
        style={{
          background: '#133d39',
          color: '#fff',
          padding: '7px 14px',
          fontSize: 13,
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <span>Sala privada · 24 horas</span>
        {link && (
          <button
            style={{ textDecoration: 'underline' }}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link)
                setNotice('Convite copiado')
              } catch {
                setNotice(link)
              }
            }}
          >
            Copiar convite para outra pessoa
          </button>
        )}
        <span role="status" style={{ overflowWrap: 'anywhere' }}>
          {notice}
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-main flex-1 min-h-0 overflow-hidden">
        <div
          className={
            currentChatUser
              ? 'hidden md:block overflow-hidden'
              : 'overflow-hidden'
          }
        >
          <ChatList />
        </div>
        {currentChatUser ? (
          <div
            className={
              messagesSearch
                ? 'grid grid-cols-1 lg:grid-cols-2 min-h-0'
                : 'grid grid-cols-1 min-h-0'
            }
          >
            <Chat />
            {messagesSearch && <SearchMessages />}
          </div>
        ) : (
          <div className="hidden md:block">
            <Empty />
          </div>
        )}
      </div>
    </div>
  )
}
