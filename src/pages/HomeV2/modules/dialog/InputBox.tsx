import { useState } from 'react';
import { Upload, message as antMessage } from 'antd';
import type { UploadProps } from 'antd';
import { Plus, MessageSquarePlus, Send, Loader2 } from 'lucide-react';
import MagicCard from '@/components/MagicCard/MagicCard';
import { RainbowButton } from '@/components/RainbowButton';
import { MAX_FILE_SIZE } from '@/api/file';
import * as conversationApi from '@/api/conversation';
import { useChatStreamStore } from '../../store/chatStreamStore';
import { useChatStream } from '../../hooks/useChatStream';

export function InputBox() {
  const inputValue = useChatStreamStore(s => s.dialog.inputValue);
  const setInput   = useChatStreamStore(s => s.setInputValue);
  const setConvId  = useChatStreamStore(s => s.setConversationId);
  const fileList   = useChatStreamStore(s => s.dialog.fileList);
  const setFileList = useChatStreamStore(s => s.setFileList);
  const reset      = useChatStreamStore(s => s.reset);
  const conversationId = useChatStreamStore(s => s.conversation.id);
  const { send, isSending } = useChatStream();
  const [busy, setBusy] = useState(false);

  const isUploading = fileList.some(f => f.status === 'uploading');
  const submitDisabled = busy || isSending || isUploading || !inputValue?.trim();

  const handleSend = async () => {
    const content = inputValue.trim();
    if (!content || submitDisabled) return;
    setBusy(true);
    try {
      let id = conversationId;
      if (!id) {
        const conv = await conversationApi.createConversation({ title: content.slice(0, 50) });
        id = conv.id;
        setConvId(id);
      }
      setInput('');
      await send(content);
    } finally {
      setBusy(false);
    }
  };

  const handleNewConversation = () => {
    reset();
  };

  const handleFileChange: UploadProps['onChange'] = ({ fileList: newList }) => {
    setFileList(newList);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="requirements-layout__input">
      <MagicCard
        className="requirements-layout__input-card"
        gradientSize={200}
        gradientColor="#37D4CF"
        gradientOpacity={0.15}
        gradientFrom="#14C9C9"
        gradientTo="#5EDFD6">
        <div className="requirements-layout__input-content">
          <textarea
            className="requirements-layout__input-textarea"
            value={inputValue || ''}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入消息..."
            rows={1}
          />
          <div className="requirements-layout__input-actions">
            <Upload
              accept="image/*,.pdf,.doc,.docx,.txt,.md"
              beforeUpload={(file) => {
                if (file.size > MAX_FILE_SIZE) {
                  antMessage.error(
                    `文件过大（${(file.size / 1024 / 1024).toFixed(0)}MB），最大支持 2GB`,
                  );
                  return Upload.LIST_IGNORE;
                }
                return false;
              }}
              fileList={fileList}
              onChange={handleFileChange}
              showUploadList={false}
              multiple>
              <button className="requirements-layout__action-btn" type="button">
                <Plus size={18} />
              </button>
            </Upload>
            <button
              className="requirements-layout__action-btn"
              onClick={handleNewConversation}
              title="新建对话"
              type="button">
              <MessageSquarePlus size={18} />
            </button>
            <RainbowButton
              className="requirements-layout__submit-btn"
              onClick={handleSend}
              disabled={submitDisabled}>
              {busy || isSending || isUploading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  send
                  <Send size={16} />
                </>
              )}
            </RainbowButton>
          </div>
        </div>
      </MagicCard>
    </div>
  );
}
